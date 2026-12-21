---
title: HaplotypeCaller
description: Call SNVs and small indels with GATK.
---

Looks at aligned reads and reports where the sample differs from the reference: single bases (SNVs) and short insertions or deletions (indels).

[Tutorial: how much depth do you need to find a variant?](/tools/haplotypecaller/tutorial/)

## When to use it
- For inherited (germline) SNVs and small indels from short DNA reads.

## When not to use it
- For tumour (somatic) variants present in only part of the cells: use a somatic caller.
- For large structural variants.
- For mitochondrial DNA: use a method made for it.

## Reference
<!-- generated: start -->
| | |
|---|---|
| Version | 4.7.0.0 |
| Tool licence | Apache-2.0 |
| Documentation | https://gatk.broadinstitute.org/hc/en-us/categories/360002369672s |
| Publication | https://doi.org/10.1101/gr.107524.110 |
| Module | [nf-core/gatk4/haplotypecaller](https://github.com/nf-core/modules/tree/117f127f95a7626b2f2e400e9e5d50c0858fc52d/modules/nf-core/gatk4/haplotypecaller) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Output mode | `--emit-ref-confidence` | NONE | NONE writes a VCF; GVCF is for joint genotyping. |
| Ploidy | `--sample-ploidy` | 2 | Applies to all regions, including sex chromosomes. |
| Min. calling confidence | `--standard-min-confidence-threshold-for-calling` | 30 | Phred-scaled. |
| Min. base quality | `--min-base-quality-score` | 10 | Bases below are not used. |
| Min. mapping quality | `--minimum-mapping-quality` | 20 | Reads below are not used. |
| PCR indel model | `--pcr-indel-model` | CONSERVATIVE | Use NONE for PCR-free libraries. |
| Ignore soft-clipped bases | `--dont-use-soft-clipped-bases` | off | Often used for RNA-seq. |

### Command the pipeline runs (default settings)
```bash
gatk --java-options "-Xmx9830M" HaplotypeCaller \
    --input "${SAMPLE}.md.bam" \
    --output ${SAMPLE}.vcf.gz \
    --reference "chr20.fa" \
    --native-pair-hmm-threads 2 \
    --tmp-dir .
```
<!-- generated: end -->

## Inputs and outputs
- **Input:** a sorted, indexed BAM with read groups and duplicates marked; the reference with its index (`.fai`) and sequence dictionary (`.dict`).
- **Output:** a VCF (`<sample>.vcf.gz`) with one line per variant site, or a GVCF if you set the output mode for joint genotyping.

## How to read the output
- **GT:** the genotype. `0/1` is one copy of the variant, `1/1` two.
- **QUAL:** how strongly the data support that the site varies.
- **DP and AD:** reads used at the site, and reads per allele.
- **GQ:** how sure the genotype is. A site can be clearly variable while its genotype is not.

## Common pitfalls
- **A raw call set is not filtered.** Filtering is a separate step with its own choices.
- **Low depth loses heterozygous variants first,** because one of the two copies may be seen too rarely.
- **Ploidy.** The default of 2 is wrong for the X and Y chromosomes of a male sample outside the shared (pseudoautosomal) regions.
- **Hard regions** (repeats, duplicated sequence) produce many more errors than easy ones. One accuracy number does not describe the genome.
