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
| Module | [biodatum/craq](https://github.com/biodatum/nf-modules/tree/9dd18dea4556058aede46fd1782f6568950a4581/modules/biodatum/craq) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Long-read preset | `-x` | map-hifi | For FASTQ input. The builder uses map-ont (Nanopore). |
| Min. mapping quality | `--mapq` | 20 | Reads below are ignored. |
| Min. clipped short reads | `--min_ngs_clip_num` | 2 | Evidence needed for a breakpoint. |
| Min. clipped long reads | `--min_sms_clip_num` | 2 | Evidence needed for a breakpoint. |
| Regional window (bp) | `--regional_window` | 50000 | Window of the regional scores. |

### Command the pipeline runs (default settings)
```bash
gzip -cdf "$ASSEMBLY" > ${SAMPLE}.craq.assembly.fa
craq \
    -g ${SAMPLE}.craq.assembly.fa \
    -sms "$LONG_READS" \
    -ngs "$READS_1,$READS_2" \
    -t 8 \
    -D ${SAMPLE}.craq \
    -x map-ont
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
