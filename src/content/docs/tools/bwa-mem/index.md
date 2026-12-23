---
title: BWA-MEM
description: Align short reads to a reference genome.
---

Finds where each short read comes from in a reference genome. The result is a BAM file: every read with its position and how sure the aligner is.

[Tutorial: where does each read come from?](/tools/bwa-mem/tutorial/)

## When to use it
- To align Illumina-type DNA reads of about 70 bases or more to a reference genome, for example before variant calling.

## When not to use it
- For long (Nanopore, PacBio) reads: use an aligner made for them, such as minimap2.
- For RNA-seq reads that cross splice sites: use a spliced aligner.

## Reference
<!-- generated: start -->
| | |
|---|---|
| Version | 0.7.19 |
| Tool licence | MIT |
| Documentation | https://bio-bwa.sourceforge.net/bwa.shtml |
| Publication | https://doi.org/10.1093/bioinformatics/btp324 |
| Pipeline step | [bwa_mem](https://github.com/biodatum/biodatum-pipeline-builder/tree/3b34a9b3b3458c0c94ae3d3ddec2417f61d6412f/spec/tools/bwa_mem) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Min. seed length | `-k` | 19 | Shorter exact matches are not used as seeds. |
| Min. alignment score | `-T` | 30 | Alignments with a lower score are not output. |
| Mark split hits secondary | `-M` | off | Mark shorter split hits as secondary (for some older tools). |
| Soft-clip supplementary | `-Y` | off | Use soft clipping for supplementary alignments. |

### Script the pipeline runs (default settings)
The same script for Nextflow and Snakemake; the variables above it are set by the pipeline.
```bash
# bwa_mem: bwa 0.7.19, htslib 1.22.1, samtools 1.22.1
PREFIX="${SAMPLE}"
THREADS=8
MEMORY_MB=30000
ARGS=''
IN_READS1="$OUT/public/${SAMPLE}_R1.fastq.gz"
IN_READS2="$OUT/public/${SAMPLE}_R2.fastq.gz"
IN_INDEX="$OUT/bwa_index/bwa_index.bwa"

index=$(find -L "$IN_INDEX" -name '*.amb' | sed 's/\.amb$//')
[[ -n $index ]] || { echo "no BWA index in $IN_INDEX" >&2; exit 1; }

bwa mem -R "@RG\tID:${SAMPLE}\tSM:${SAMPLE}\tPL:ILLUMINA" $ARGS -t "$THREADS" \
    "$index" "$IN_READS1" ${IN_READS2:+"$IN_READS2"} \
    | samtools sort --threads "$THREADS" -o "${PREFIX}.bam" -
```
<!-- generated: end -->

## Inputs and outputs
- **Input:** paired or single-end FASTQ files, and the reference indexed with `bwa index`.
- **Output:** a coordinate-sorted BAM (`<sample>.bam`). The builder adds a read group with the sample name, which GATK needs.

## How to read the output
- **Mapped reads** (`samtools flagstat`): the share of reads that got a position. It does not say that the position is right.
- **Properly paired:** both reads of a pair map at the expected distance and orientation.
- **Mapping quality (MAPQ):** from 0 to 60. 60 means the aligner sees no real alternative; 0 means the read fits equally well somewhere else.

## After alignment: duplicates
Copies of the same original DNA fragment are not independent evidence. Picard **MarkDuplicates** flags them, so that later steps ignore them. It marks, and does not delete, unless you ask it to.

## Common pitfalls
- **Wrong reference version.** Positions from GRCh37 and GRCh38 do not match.
- **A partial reference.** Reads from elsewhere in the genome may then be placed wrongly, with high confidence. Align to the whole genome with real data.
- **Missing read group.** Several GATK tools stop without it.
- **High mapping rate, wrong organism or sample.** Mapping statistics do not test identity.
