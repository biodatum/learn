---
title: "Tutorial: how deep is the coverage?"
description: Measure read depth over a region of a real human alignment with mosdepth, by hand and with Nextflow, and see what duplicates do to it.
---

You count how many reads cover each position of an alignment, in a region and over the whole chromosome, and see how the duplicate flag changes the answer. You run it by hand, then as a Nextflow pipeline.

**You need:** a Linux terminal, internet access, `mamba` (or `conda`), Nextflow 25.04 or newer for part 2, and several GB of free disk.
**Time:** about 30 minutes.

**The data:** reads of HG002, a public reference human sample of [Genome in a Bottle](https://registry.opendata.aws/giab/) (NIST), from a 200,000-base region of chromosome 20, aligned and marked for duplicates as in the [MarkDuplicates tutorial](/tools/markduplicates/tutorial/).

## Part 1: on the command line

### 1. Install the tools
```bash
mamba create -n depth -c conda-forge -c bioconda bwa=0.7.19 samtools=1.22.1 picard=3.5.0 mosdepth=0.3.14
conda activate depth
mkdir depth && cd depth
```

### 2. Get the alignment
Steps 2 to 4 of the BWA-MEM tutorial and the duplicate marking, in one block:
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
samtools flagstat HG002.md.bam | grep "primary duplicates"
```
```text expect
202 + 0 primary duplicates
```

### 3. Depth over the whole chromosome
```bash run
mosdepth --no-per-base -t 4 HG002 HG002.md.bam
grep -P '^(chrom|chr20)\t' HG002.mosdepth.summary.txt
```
```text expect
chrom	length	bases	mean	min	max
chr20	64444167	6004480	0.09	0	57
```
`mosdepth` writes a summary and a distribution file. `bases` is the sum of the depth over all positions, `mean` is that divided by the length, `max` is the deepest position. The mean over chromosome 20 is 0.09 only because the reads come from 200,000 of its 64 million bases.

### 4. Depth over the region
Give `mosdepth` the region to summarise as a BED file:
```bash run
printf 'chr20\t10000000\t10200000\n' > region.bed
mosdepth --no-per-base --by region.bed -t 4 region HG002.md.bam
zcat region.regions.bed.gz
```
```text expect
chr20	10000000	10200000	30.00
```
The mean depth in the region is 30 reads per position. The `--no-per-base` option skips the file with a depth for every single base, which is large.

### 5. Change one setting: count the duplicates too
By default `mosdepth` ignores reads that are unmapped, secondary, failed or **duplicates** (`--flag 1796`). Count all of them:
```bash run
mosdepth --no-per-base --by region.bed --flag 0 -t 4 all HG002.md.bam
zcat all.regions.bed.gz
mosdepth --no-per-base --flag 0 -t 4 allchr HG002.md.bam
grep -P '^chr20\t' allchr.mosdepth.summary.txt | cut -f1,3
```
```text expect
chr20	10000000	10200000	30.14
chr20	6033595
```
**Think about it:** the depth rises from 30.00 to 30.14 and the total from 6,004,480 to 6,033,595 bases. Those 29,115 bases of depth are copies of the same fragments; they add no independent evidence. For a library with 20 % duplicates the difference would be large.

## Part 2: the same steps with Nextflow

### 1. Build the pipeline
In the [builder](https://builder.biodatum.io), build the pipeline of the [MarkDuplicates tutorial](/tools/markduplicates/tutorial/) and add **mosdepth**. Connect picard_markduplicates `bam` to mosdepth `bam` and samtools_index `index` to mosdepth `bai`. Click **mosdepth**, untick **Use default settings** and tick **Skip per-base depth**. Press **Download → Download Project** and unzip it.

### 2. Run it
```bash
cd my-pipeline
export MAMBA_ALWAYS_YES=true
nextflow run main.nf -profile test,mamba
```

### 3. Compare with part 1
```bash
grep -P '^chr20\t' results/mosdepth/HG002.mosdepth.summary.txt
```
This gives the chromosome-wide line of step 3. The pipeline has no region file, so it reports the whole chromosome.

### 4. Change the setting in the builder
Set **Exclude SAM flags** of mosdepth to 0, download the project again, unzip it into a new folder and run: the `bases` column becomes 6033595, as in step 5.

## If it fails
- **The run seems to hang while creating the environment:** `export MAMBA_ALWAYS_YES=true` first.
- **Your numbers differ:** check the versions of step 1.

## What next
Put the depth, the duplicate metrics and the alignment counts into [one report with MultiQC](/tools/multiqc/tutorial/).
