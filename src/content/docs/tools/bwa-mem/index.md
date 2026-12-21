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
| Module | [nf-core/bwa/mem](https://github.com/nf-core/modules/tree/117f127f95a7626b2f2e400e9e5d50c0858fc52d/modules/nf-core/bwa/mem) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Min. seed length | `-k` | 19 | Shorter exact matches are not used as seeds. |
| Min. alignment score | `-T` | 30 | Alignments with a lower score are not output. |
| Mark split hits secondary | `-M` | off | Mark shorter split hits as secondary (for some older tools). |
| Soft-clip supplementary | `-Y` | off | Use soft clipping for supplementary alignments. |

### Command the pipeline runs (default settings)
```bash
bwa mem \
    -R '@RG\tID:'"$SAMPLE"'\tSM:'"$SAMPLE"'\tPL:ILLUMINA' \
    -t 8 \
    bwa/chr20 \
    "${SAMPLE}_R1.fastq.gz" "${SAMPLE}_R2.fastq.gz" \
    | samtools sort --threads 8 -o ${SAMPLE}.bam -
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
