---
title: mosdepth
description: Fast read-depth calculation from an alignment.
---

Counts how many reads cover each position (or each window or region) of a BAM or CRAM file and summarises the depth per chromosome.

[Tutorial: how deep is the coverage?](/tools/mosdepth/tutorial/)

## When to use it
- To check the sequencing depth of a whole-genome or exome alignment, per chromosome or per region.
- To find regions with too little coverage to call variants.

## When not to use it
- For the number of reads or the mapping rate: use `samtools flagstat`.
- To judge the evenness of coverage with a single number: the mean hides it; look at the distribution file.

## Reference
<!-- generated: start -->
| | |
|---|---|
| Version | 0.3.14 |
| Tool licence | MIT |
| Documentation | https://github.com/brentp/mosdepth |
| Publication | https://doi.org/10.1093/bioinformatics/btx699 |
| Pipeline step | [mosdepth](https://github.com/biodatum/biodatum-pipeline-builder/tree/3b34a9b3b3458c0c94ae3d3ddec2417f61d6412f/spec/tools/mosdepth) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Skip per-base depth | `--no-per-base` | off | Faster and much smaller output. The builder turns it on. |
| Window size (bp) | `--by` | 0 | Mean depth per window. 0 = none. Not with a BED input. |
| Min. mapping quality | `--mapq` | 0 | Reads below are ignored. |
| Exclude SAM flags | `--flag` | 1796 | 1796 = unmapped, secondary, failed QC, duplicate. |
| Fast mode | `--fast-mode` | off | Do not look at CIGAR operations or correct mate overlaps. |

### Script the pipeline runs (default settings)
The same script for Nextflow and Snakemake; the variables above it are set by the pipeline.
```bash
# mosdepth: mosdepth 0.3.14, htslib 1.23.1
PREFIX="${SAMPLE}"
THREADS=6
MEMORY_MB=12000
ARGS='--no-per-base'
IN_BAM="$OUT/picard_markduplicates/${SAMPLE}.md.bam"
IN_BAI="$OUT/samtools_index/${SAMPLE}.bai"
IN_BED=''

ln -s "$(realpath "$IN_BAM")" in.bam
ln -s "$(realpath "$IN_BAI")" in.bam.bai
mosdepth --threads "$THREADS" ${IN_BED:+--by "$IN_BED"} $ARGS "$PREFIX" in.bam
```
<!-- generated: end -->

## Inputs and outputs
- **Input:** a sorted, indexed BAM or CRAM file; optionally a BED file of regions (and the reference for CRAM).
- **Output:** `<prefix>.mosdepth.summary.txt` (length, bases, mean, min, max per chromosome), `<prefix>.mosdepth.global.dist.txt` (the share of bases at each depth), and, unless switched off, a depth per base.

## How to read the output
- **mean** is bases / length. A chromosome with large gaps or masked regions has a low mean for that reason.
- **global.dist** gives, for each depth, the share of bases covered at least that deep: read it to see how much of the genome has 10x or 30x.

## Common pitfalls
- **The default skips duplicate-marked reads** (and unmapped, secondary and failed ones). Without a MarkDuplicates step the depth is overstated.
- **The mean over a chromosome includes regions with no reads.** Use a BED file to ask for a region.
- **Per-base output is big** (hundreds of MB for a genome); switch it off if you only need the summary.
