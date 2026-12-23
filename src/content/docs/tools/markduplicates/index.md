---
title: MarkDuplicates
description: Mark read pairs that copy the same DNA fragment.
---

Finds reads that come from the same original DNA fragment (PCR or optical copies) in a coordinate-sorted alignment and flags all but one of them. It also writes a metrics file with the share of duplicates.

[Tutorial: which reads are copies of each other?](/tools/markduplicates/tutorial/)

## When to use it
- After alignment and before variant calling or depth calculation, for DNA sequenced from an amplified library.
- To measure how much of a library is redundant.

## When not to use it
- For amplicon or targeted-PCR data, where reads at the same position are expected.
- For RNA-seq, where highly expressed genes give many identical reads.

## Reference
<!-- generated: start -->
| | |
|---|---|
| Version | 3.5.0 |
| Tool licence | MIT |
| Documentation | https://broadinstitute.github.io/picard/ |
| Publication | no journal article; see the documentation |
| Pipeline step | [picard_markduplicates](https://github.com/biodatum/biodatum-pipeline-builder/tree/3b34a9b3b3458c0c94ae3d3ddec2417f61d6412f/spec/tools/picard_markduplicates) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Optical duplicate distance | `--OPTICAL_DUPLICATE_PIXEL_DISTANCE` | 100 | Use 2500 for patterned flowcells (e.g. NovaSeq). |
| Remove duplicates | `--REMOVE_DUPLICATES` | off | By default duplicates are only marked. |
| Remove only optical duplicates | `--REMOVE_SEQUENCING_DUPLICATES` | off | Ignored if all duplicates are removed. |

### Script the pipeline runs (default settings)
The same script for Nextflow and Snakemake; the variables above it are set by the pipeline.
```bash
# picard_markduplicates: picard 3.5.0
PREFIX="${SAMPLE}"
THREADS=6
MEMORY_MB=16000
ARGS=''
IN_BAM="$OUT/bwa_mem/${SAMPLE}.bam"

picard "-Xmx$(( MEMORY_MB * 8 / 10 ))M" MarkDuplicates $ARGS \
    --INPUT "$IN_BAM" --OUTPUT "${PREFIX}.md.bam" --METRICS_FILE "${PREFIX}.md.metrics.txt"
```
<!-- generated: end -->

## Inputs and outputs
- **Input:** a coordinate-sorted BAM file.
- **Output:** a BAM file with the duplicate flag set (or the duplicates removed), and a metrics text file.

## How to read the output
- **PERCENT_DUPLICATION** (a fraction, not a percent) and **ESTIMATED_LIBRARY_SIZE:** how redundant the library is, and how many different fragments it had.
- **READ_PAIR_OPTICAL_DUPLICATES:** a part of the pair duplicates caused by the flow cell, not by PCR.

## Common pitfalls
- **The pixel distance depends on the flow cell.** The default (100) suits unpatterned flow cells; for patterned ones (NovaSeq, HiSeq X) use 2,500, or the optical share is underestimated.
- **Marked is not removed.** Tools that ignore the flag still count duplicates.
- **Unsorted or name-sorted input** gives wrong results; sort by coordinate first.
