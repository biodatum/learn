---
title: fastp
description: Trim and filter short reads.
---

Trims and filters short (Illumina-type) reads and writes a quality report.

[Tutorial: what does trimming do to your reads?](/tools/fastp/tutorial/)

## When to use it
- Before alignment or assembly, to remove adapter sequence and reads of very poor quality.
- To get a first quality report of paired or single-end short reads.

## When not to use it
- For long (Nanopore, PacBio) reads: in the builder, use Chopper to filter them.
- If your downstream tool asks for untrimmed reads, or your reads were already trimmed. Check its documentation.

## Reference
<!-- generated: start -->
| | |
|---|---|
| Version | 1.4.0 |
| Tool licence | MIT |
| Documentation | https://github.com/OpenGene/fastp |
| Publication | https://doi.org/10.1093/bioinformatics/bty560 |
| Pipeline step | [fastp](https://github.com/biodatum/biodatum-pipeline-builder/tree/3b34a9b3b3458c0c94ae3d3ddec2417f61d6412f/spec/tools/fastp) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Qualified base quality | `--qualified_quality_phred` | 15 | A base at or above this Phred score counts as qualified. |
| Max. unqualified bases (%) | `--unqualified_percent_limit` | 40 | Reads with a larger share of unqualified bases are discarded. |
| Max. N bases | `--n_base_limit` | 5 | Reads with more N bases are discarded. |
| Min. read length | `--length_required` | 15 | Shorter reads are discarded. |
| Max. read length | `--length_limit` | 0 | Longer reads are discarded. 0 = no limit. |
| Min. mean read quality | `--average_qual` | 0 | 0 = no requirement. |
| Trim bases at 5' end | `--trim_front1` | 0 | Applied to both reads of a pair. |
| Trim bases at 3' end | `--trim_tail1` | 0 | Applied to both reads of a pair. |
| Sliding-window cut from 5' | `--cut_front` | off | Drop low-quality windows from the start of the read. |
| Sliding-window cut from 3' | `--cut_tail` | off | Drop low-quality windows from the end of the read. |
| Cut at first bad window | `--cut_right` | off | Scan from 5' and remove everything from the first low-quality window. |
| Window size | `--cut_window_size` | 4 | Used by the sliding-window cuts. |
| Window mean quality | `--cut_mean_quality` | 20 | Used by the sliding-window cuts. |
| Always trim polyG | `--trim_poly_g` | off | By default only done automatically for NextSeq/NovaSeq data. |
| Trim polyX | `--trim_poly_x` | off | Remove homopolymer tails at the 3' end. |
| Correct overlapping pairs | `--correction` | off | Paired-end only. |
| Remove duplicates | `--dedup` | off | Drop duplicated reads or pairs. |
| Disable adapter trimming | `--disable_adapter_trimming` | off | Adapters are trimmed unless this is on. |

### Script the pipeline runs (default settings)
The same script for Nextflow and Snakemake; the variables above it are set by the pipeline.
```bash
# fastp: fastp 1.4.0
PREFIX="${SAMPLE}"
THREADS=6
MEMORY_MB=30000
ARGS=''
IN_READS1="$READS_1"
IN_READS2="$READS_2"
IN_ADAPTERS=''

# Inputs are linked under the sample name so that reports are labelled with it.
T=$(( THREADS - 1 )); [[ -z $IN_READS2 ]] || T=$(( THREADS - 2 )); (( T >= 2 )) || T=2   # fastp's reader threads come on top
adapters=(); [[ -z $IN_ADAPTERS ]] || adapters=(--adapter_fasta "$IN_ADAPTERS")

if [[ -n $IN_READS2 ]]; then
    ln -s "$(realpath "$IN_READS1")" "${PREFIX}_R1.fastq.gz"
    ln -s "$(realpath "$IN_READS2")" "${PREFIX}_R2.fastq.gz"
    reads=(--in1 "${PREFIX}_R1.fastq.gz" --in2 "${PREFIX}_R2.fastq.gz"
           --out1 "${PREFIX}_R1.fastp.fastq.gz" --out2 "${PREFIX}_R2.fastp.fastq.gz" --detect_adapter_for_pe)
else
    ln -s "$(realpath "$IN_READS1")" "${PREFIX}.fastq.gz"
    reads=(--in1 "${PREFIX}.fastq.gz" --out1 "${PREFIX}.fastp.fastq.gz")
fi

fastp "${reads[@]}" "${adapters[@]}" \
    --json "${PREFIX}.fastp.json" --html "${PREFIX}.fastp.html" \
    --thread "$T" $ARGS \
    2> >(tee "${PREFIX}.fastp.log" >&2)
```
<!-- generated: end -->

## Inputs and outputs
- **Input:** one or two FASTQ files per sample (`fastq_1`, `fastq_2` in the samplesheet); optionally a FASTA file of adapter sequences.
- **Output:** the trimmed reads (`<sample>_R1.fastp.fastq.gz`, `<sample>_R2.fastp.fastq.gz`), a report to read (`.html`), the same numbers for programs (`.json`, which MultiQC collects) and the log (`.log`).

## How to read the output
- **Filtering result** (in the log): how many reads were kept, and why the others were dropped. The reasons and the kept reads add up to the input.
- **Q20 and Q30 bases, before and after:** the share of bases with an error probability of at most 1 in 100 and 1 in 1,000, as estimated by the sequencer.
- **Reads with adapter trimmed:** how many reads contained adapter sequence.

## Common pitfalls
- **The default filter is lenient.** A read is dropped only if more than 40 % of its bases are below Q15. Poor read ends stay unless you switch on one of the "cut" settings.
- **Passing the filter does not make data good.** fastp does not test for contamination or for the wrong organism.
- **Compare before and after.** A strict setting can remove a large share of your data for a small gain.
- **Poly-G tails** are trimmed automatically only for NextSeq and NovaSeq data.
