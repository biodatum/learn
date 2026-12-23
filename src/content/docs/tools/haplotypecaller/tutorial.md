---
title: "Tutorial: how much depth do you need to find a variant?"
description: Call variants on real human reads, compare them with the known answer, then remove most of the reads.
---

You call variants in a small region of a human genome, compare them with variants that are known to be true there, and then repeat with far fewer reads.

**You need:** a Linux terminal, internet access, `mamba` (or `conda`), Nextflow 25.04 or newer for part 2, and several GB of free disk.
**Time:** about 40 minutes.
**Helpful before:** the [BWA-MEM tutorial](/tools/bwa-mem/tutorial/), which explains the alignment steps used here.

**The data:** reads of HG002, a public reference human sample of [Genome in a Bottle](https://registry.opendata.aws/giab/) (NIST), for a 200,000 base region of chromosome 20, with Genome in a Bottle's benchmark variants for that sample (version 4.2.1).

## Part 1: on the command line

### 1. Install the tools
```bash
mamba create -n variants -c conda-forge -c bioconda bwa=0.7.19 samtools=1.22.1 picard=3.5.0 gatk4-lite=4.7.0.0 bcftools=1.22
conda activate variants
mkdir variants && cd variants
```

### 2. Reference, reads and alignment
```bash run
giab=https://giab.s3.amazonaws.com
samtools faidx $giab/release/references/GRCh38/GCA_000001405.15_GRCh38_no_alt_analysis_set.fasta.gz chr20 > chr20.fa
bam=$giab/data/AshkenazimTrio/HG002_NA24385_son/NIST_HiSeq_HG002_Homogeneity-10953946/NHGRI_Illumina300X_AJtrio_novoalign_bams/HG002.GRCh38.60x.1.bam
samtools view -b --subsample 0.5 --subsample-seed 7 "$bam" chr20:10000000-10200000 \
    | samtools collate -u -O - collate_tmp \
    | samtools fastq -1 HG002_R1.fastq.gz -2 HG002_R2.fastq.gz -0 /dev/null -s /dev/null -n -

mkdir -p bwa
bwa index -p bwa/chr20 chr20.fa
bwa mem -t 4 -R '@RG\tID:HG002\tSM:HG002\tPL:ILLUMINA' bwa/chr20 HG002_R1.fastq.gz HG002_R2.fastq.gz \
    | samtools sort --threads 4 -o HG002.bam -
picard MarkDuplicates --INPUT HG002.bam --OUTPUT HG002.md.bam --METRICS_FILE HG002.md.metrics.txt
samtools index HG002.md.bam
samtools coverage -r chr20:10000000-10200000 HG002.md.bam | cut -f4,7
```
```text expect
numreads	meandepth
41197	30.3374
```
The last table gives the number of reads and the mean depth.

### 3. Prepare the reference for GATK
```bash run
samtools faidx chr20.fa
gatk CreateSequenceDictionary --REFERENCE chr20.fa
```

### 4. Call the variants
```bash run
gatk HaplotypeCaller --input HG002.md.bam --reference chr20.fa --output HG002.vcf.gz --native-pair-hmm-threads 2
echo "variant lines: $(bcftools view -H HG002.vcf.gz | wc -l)"
bcftools view -H HG002.vcf.gz | head -3 | cut -f1,2,4,5,10
```
```text expect
variant lines: 501
chr20	10002077	G	A	1/1:0,28:28:84:1140,84,0
chr20	10002161	A	T	0/1:9,8:17:99:286,0,311
chr20	10002243	T	C	0/1:11,14:25:99:473,0,314
```
Each line shows the position, the reference and the sample's allele, and the sample column, which starts with the genotype (`0/1` or `1/1`).

### 5. Get the known answer
Genome in a Bottle publishes the variants of HG002, and the intervals in which that list is considered complete and reliable.
```bash run
release=https://giab.s3.amazonaws.com/release/AshkenazimTrio/HG002_NA24385_son/NISTv4.2.1/GRCh38/HG002_GRCh38_1_22_v4.2.1_benchmark
tabix -h $release.vcf.gz chr20:10000000-10200000 | bgzip > HG002.truth.vcf.gz
tabix -p vcf HG002.truth.vcf.gz
curl -fsSL -o confident.bed ${release}_noinconsistent.bed
awk 'BEGIN { OFS = "\t" } $1 == "chr20" { s = $2 > 9999999 ? $2 : 9999999; e = $3 < 10200000 ? $3 : 10200000; if (s < e) print $1, s, e }' confident.bed > region.bed
echo "reliable bases in the region: $(awk '{ n += $3 - $2 } END { print n }' region.bed)"
```
```text expect
reliable bases in the region: 194414
```

### 6. Compare
The same variant can be written in more than one way, so both files are first normalised and cut to the reliable intervals.
```bash run
for name in HG002.truth HG002; do
    bcftools norm -m-any -f chr20.fa $name.vcf.gz -Ou 2> /dev/null \
        | bcftools view -T region.bed -e 'ALT="*"' -Oz -o $name.compare.vcf.gz
    bcftools index -t $name.compare.vcf.gz
done
bcftools isec -p comparison HG002.truth.compare.vcf.gz HG002.compare.vcf.gz
echo "found:  $(grep -vc '^#' comparison/0002.vcf)"
echo "missed: $(grep -vc '^#' comparison/0000.vcf)"
echo "extra:  $(grep -vc '^#' comparison/0001.vcf)"
paste <(bcftools query -f '[%GT]\n' comparison/0002.vcf) <(bcftools query -f '[%GT]\n' comparison/0003.vcf) \
    | awk '{ if (gsub(/1/, "", $1) != gsub(/1/, "", $2)) n++ } END { print "wrong genotype: " n + 0 }'
```
```text expect
found:  440
missed: 0
extra:  0
wrong genotype: 0
```
- **found:** in both lists. **missed:** known but not called. **extra:** called but not known.
- **wrong genotype:** found, but with a different number of variant copies.

:::caution[Do not read this as the accuracy of the method]
This is an easy region, only its reliable intervals are counted, and the reads were pre-selected. Whole genomes are harder. Formal benchmarking uses tools such as hap.py.
:::

### 7. Take the reads away
Keep 5 % of the read pairs instead of 50 % and repeat.
```bash run
bam=https://giab.s3.amazonaws.com/data/AshkenazimTrio/HG002_NA24385_son/NIST_HiSeq_HG002_Homogeneity-10953946/NHGRI_Illumina300X_AJtrio_novoalign_bams/HG002.GRCh38.60x.1.bam
samtools view -b --subsample 0.05 --subsample-seed 7 "$bam" chr20:10000000-10200000 \
    | samtools collate -u -O - collate_low \
    | samtools fastq -1 low_R1.fastq.gz -2 low_R2.fastq.gz -0 /dev/null -s /dev/null -n -
bwa mem -t 4 -R '@RG\tID:HG002\tSM:HG002\tPL:ILLUMINA' bwa/chr20 low_R1.fastq.gz low_R2.fastq.gz \
    | samtools sort --threads 4 -o low.bam -
picard MarkDuplicates --INPUT low.bam --OUTPUT low.md.bam --METRICS_FILE low.md.metrics.txt
samtools index low.md.bam
samtools coverage -r chr20:10000000-10200000 low.md.bam | cut -f4,7
gatk HaplotypeCaller --input low.md.bam --reference chr20.fa --output low.vcf.gz --native-pair-hmm-threads 2
bcftools norm -m-any -f chr20.fa low.vcf.gz -Ou 2> /dev/null | bcftools view -T region.bed -e 'ALT="*"' -Oz -o low.compare.vcf.gz
bcftools index -t low.compare.vcf.gz
bcftools isec -p comparison_low HG002.truth.compare.vcf.gz low.compare.vcf.gz
echo "found:  $(grep -vc '^#' comparison_low/0002.vcf)"
echo "missed: $(grep -vc '^#' comparison_low/0000.vcf)"
echo "extra:  $(grep -vc '^#' comparison_low/0001.vcf)"
paste <(bcftools query -f '[%GT]\n' comparison_low/0002.vcf) <(bcftools query -f '[%GT]\n' comparison_low/0003.vcf) \
    | awk '{ if (gsub(/1/, "", $1) != gsub(/1/, "", $2)) n++ } END { print "wrong genotype: " n + 0 }'
```
```text expect
numreads	meandepth
4103	3.02291
found:  286
missed: 154
extra:  0
wrong genotype: 21
```
**Think about it:** with so few reads, many variants are missed and some genotypes are wrong. Why would a variant with two copies be easier to find than one with a single copy?

Try 0.1, 0.25 and 1 yourself and note where the gain stops.

## Part 2: the same steps with Nextflow

### 1. Build the pipeline
In the [builder](https://builder.biodatum.io), add **Public reads (region)**, **BWA index**, **BWA mem**, **MarkDuplicates**, **samtools index**, **samtools faidx**, **Sequence dictionary** and **HaplotypeCaller**. Connect:

| From | To |
|---|---|
| public `reference` | bwa_index `fasta`, bwa_mem `fasta`, samtools_faidx `fasta`, gatk4_createsequencediction `fasta`, gatk4_haplotypecaller `fasta` |
| public `reads` | bwa_mem `reads` |
| bwa_index `index` | bwa_mem `index` |
| bwa_mem `bam` | picard_markduplicates `bam` |
| picard_markduplicates `bam` | samtools_index `bam`, gatk4_haplotypecaller `bam` |
| samtools_index `index` | gatk4_haplotypecaller `bai` |
| samtools_faidx `fai` | gatk4_haplotypecaller `fai` |
| gatk4_createsequencediction `dict` | gatk4_haplotypecaller `dict` |

Leave **Nextflow** selected, press **Download → Download Project** and unzip it next to your `variants` folder.

### 2. Run it
```bash
cd my-pipeline
export MAMBA_ALWAYS_YES=true
nextflow run main.nf -profile test,mamba
```

### 3. Compare with part 1
```bash
bcftools view -H results/gatk4_haplotypecaller/HG002.vcf.gz | md5sum
bcftools view -H ../variants/HG002.vcf.gz | md5sum
```
The two checksums should be identical. The known variants and reliable intervals of the region are in `results/public/`.

### 4. Change the input in the builder
Click the **public** step and set **Fraction of read pairs to keep** to 0.05. Download the project again, unzip it into a new folder and run. You get the call set of step 7 without typing any of its commands.

## If it fails
- **The run seems to hang while creating the environment:** `export MAMBA_ALWAYS_YES=true` first.
- **GATK says the `.dict` file does not exist:** run step 3 in the folder that holds `chr20.fa`.
- **Your numbers differ:** check the tool versions; this tutorial was written with those of step 1.

## What next
Pick another region (at most 2 Mb) in the builder and compare again. Read the [HaplotypeCaller page](/tools/haplotypecaller/) before using this on your own data: a raw call set still needs filtering.
