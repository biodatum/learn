---
title: CRAQ
description: Find assembly errors from reads that stop mapping at the same place.
---

Maps long and short reads to an assembly and looks for places where many reads are cut off (clipped) at the same position. These are candidate errors, reported as small regional errors and as structural errors, plus an assembly quality index (AQI).

[Tutorial: where do the reads stop agreeing with the assembly?](/tools/craq/tutorial/)

## When to use it
- To locate misassemblies and small errors in an assembly when you have both long and short reads of the same individual.
- To get a score that combines the two kinds of evidence.

## When not to use it
- Without short reads, or without long reads: the builder's module needs both.
- To judge an assembly of a diploid genome without care: places where 40-60 % of the reads are clipped can be a real difference between the two haplotypes. CRAQ reports these separately (CRH, CSH) from errors.

## Reference
<!-- generated: start -->
| | |
|---|---|
| Version | 1.0.9 |
| Tool licence | MIT |
| Documentation | https://github.com/JiaoLaboratory/CRAQ#readme |
| Publication | no journal article; see the documentation |
| Pipeline step | [craq](https://github.com/biodatum/biodatum-pipeline-builder/tree/3b34a9b3b3458c0c94ae3d3ddec2417f61d6412f/spec/tools/craq) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Long-read preset | `-x` | map-hifi | For FASTQ input. The builder uses map-ont (Nanopore). |
| Min. mapping quality | `--mapq` | 20 | Reads below are ignored. |
| Min. clipped short reads | `--min_ngs_clip_num` | 2 | Evidence needed for a breakpoint. |
| Min. clipped long reads | `--min_sms_clip_num` | 2 | Evidence needed for a breakpoint. |
| Regional window (bp) | `--regional_window` | 50000 | Window of the regional scores. |

### Script the pipeline runs (default settings)
The same script for Nextflow and Snakemake; the variables above it are set by the pipeline.
```bash
# craq: craq 1.0.9
PREFIX="${SAMPLE}"
THREADS=8
MEMORY_MB=30000
ARGS='-x map-ont'
IN_ASSEMBLY="$ASSEMBLY"
IN_LONG_READS="$LONG_READS"
IN_LONG_INDEX=''
IN_SHORT_READS1="$READS_1"
IN_SHORT_READS2="$READS_2"
IN_SHORT_INDEX=''

# CRAQ needs an uncompressed assembly; gzip -f passes a file that is not compressed through
# in a folder of its own, so that it cannot be written over the input
mkdir craq_input
gzip -cdf "$IN_ASSEMBLY" > craq_input/assembly.fa
# An index has to lie next to its BAM. CRAQ follows links and then expects the real file name, so the link keeps it.
beside() { # <folder> <bam> <bai>: prints the path of the BAM to use
    local name
    name=$(basename "$(realpath "$2")")
    mkdir "$1"
    ln -s "$(realpath "$2")" "$1/$name"
    ln -s "$(realpath "$3")" "$1/$name.bai"
    printf '%s\n' "$1/$name"
}
long=$IN_LONG_READS
[[ -z $IN_LONG_INDEX ]] || long=$(beside long_bam "$IN_LONG_READS" "$IN_LONG_INDEX")
short=$IN_SHORT_READS1${IN_SHORT_READS2:+,$IN_SHORT_READS2}
[[ -z $IN_SHORT_INDEX ]] || short=$(beside short_bam "$IN_SHORT_READS1" "$IN_SHORT_INDEX")
if [[ -n $IN_LONG_INDEX && -n $IN_SHORT_INDEX && $(basename "$long") == $(basename "$short") ]]; then
    echo "CRAQ cannot use two BAM files with the same name: $(basename "$long")" >&2
    exit 1
fi
out=$PREFIX
craq -g craq_input/assembly.fa -sms "$long" -ngs "$short" -t "$THREADS" -D "$out" $ARGS
# CRAQ can exit with status 0 after errors, so the reports are checked
test -s "$out"/runAQI_out/out_final.Report
test -s "$out"/LRout/LR_sort.depth || { echo "ERROR: CRAQ did not analyse the long reads" >&2; exit 3; }
test -s "$out"/SRout/SR_sort.depth || { echo "ERROR: CRAQ did not analyse the short reads" >&2; exit 3; }
awk 'NR > 1 { found = 1 } END { exit !found }' "$out"/runAQI_out/out_regional.Report || { echo "ERROR: CRAQ produced no per-sequence results" >&2; exit 3; }
for f in out_final.Report out_regional.Report out_regional.AQI.bdg; do cp "$out/runAQI_out/$f" "${PREFIX}.craq.$f"; done
for f in "$out"/runAQI_out/{locER,strER}_out/*.bed; do [[ ! -e $f ]] || cp "$f" "${PREFIX}.craq.$(basename "$f")"; done
```
<!-- generated: end -->

## Inputs and outputs
- **Input:** the assembly (FASTA, not compressed), long reads and short reads (FASTQ, or sorted indexed BAM files).
- **Output:** `out_final.Report` (genome-wide scores, only for sequences of at least 1 Mb), `out_regional.Report`, a bedGraph of the regional score, and BED files of the errors (`locER_out` regional, `strER_out` structural).

## How to read the output
- **CRE / CSE:** clipped-read evidence for a regional / structural error. CRH / CSH are the same signal at the 40-60 % level, probably haplotype differences.
- **R-AQI / S-AQI:** the regional and structural quality index; 100 is best.

## Common pitfalls
- **CRAQ links its inputs into its output folder by the name of the file they point to.** A samplesheet entry that is a symlink with a different name than its target makes it fail with "genome.fa is not found". Use real files.
- **The genome-wide table skips sequences below 1 Mb.** For a fragmented assembly use the regional report.
- **Errors at the very ends of a sequence** (position 1 and the last position) are normal: reads cannot map across a chromosome end.
