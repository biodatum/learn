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
| Pipeline step | [gatk4_haplotypecaller](https://github.com/biodatum/biodatum-pipeline-builder/tree/3b34a9b3b3458c0c94ae3d3ddec2417f61d6412f/spec/tools/gatk4_haplotypecaller) |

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

### Script the pipeline runs (default settings)
The same script for Nextflow and Snakemake; the variables above it are set by the pipeline.
```bash
# gatk4_haplotypecaller: gatk4-lite 4.7.0.0
PREFIX="${SAMPLE}"
THREADS=6
MEMORY_MB=12000
ARGS=''
IN_BAM="$OUT/picard_markduplicates/${SAMPLE}.md.bam"
IN_BAI="$OUT/samtools_index/${SAMPLE}.bai"
IN_INTERVALS=''
IN_DRAGSTR_MODEL=''
IN_FASTA="$OUT/public/reference.fa"
IN_FAI="$OUT/samtools_faidx/samtools_faidx.fai"
IN_DICT="$OUT/gatk4_createsequencediction/gatk4_createsequencediction.dict"
IN_DBSNP=''
IN_DBSNP_TBI=''

# GATK finds the indexes and the dictionary by their names next to the file
ln -s "$(realpath "$IN_BAM")" in.bam
ln -s "$(realpath "$IN_BAI")" in.bam.bai
case $IN_FASTA in *.gz) echo "the reference must be uncompressed" >&2; exit 1 ;; esac
ln -s "$(realpath "$IN_FASTA")" ref.fa
ln -s "$(realpath "$IN_FAI")" ref.fa.fai
ln -s "$(realpath "$IN_DICT")" ref.dict
extra=()
if [[ -n $IN_DBSNP ]]; then
    ln -s "$(realpath "$IN_DBSNP")" dbsnp.vcf.gz
    ln -s "$(realpath "$IN_DBSNP_TBI")" dbsnp.vcf.gz.tbi
    extra+=(--dbsnp dbsnp.vcf.gz)
fi
[[ -z $IN_INTERVALS ]] || extra+=(--intervals "$IN_INTERVALS")
[[ -z $IN_DRAGSTR_MODEL ]] || extra+=(--dragstr-params-path "$IN_DRAGSTR_MODEL")
java=(--java-options "-Xmx$(( MEMORY_MB * 8 / 10 ))M -XX:-UsePerfData")
gatk "${java[@]}" HaplotypeCaller --input in.bam --output "${PREFIX}.vcf.gz" --reference ref.fa \
    --native-pair-hmm-threads "$THREADS" "${extra[@]}" --tmp-dir . $ARGS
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
