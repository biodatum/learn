---
title: "Tutorial: which reads are copies of each other?"
description: Mark duplicate read pairs in a real alignment with Picard, read the metrics, remove them, by hand and with Nextflow.
---

You mark the read pairs that come from the same original DNA fragment, read the report, and then remove them and see what changes. You run it by hand, then as a Nextflow pipeline.

**You need:** a Linux terminal, internet access, `mamba` (or `conda`), Nextflow 25.04 or newer for part 2, and several GB of free disk.
**Time:** about 30 minutes.

**The data:** reads of HG002, a public reference human sample of [Genome in a Bottle](https://registry.opendata.aws/giab/) (NIST): the reads of a 200,000-base region of chromosome 20, about 30 per position. The first step of part 1 aligns them (the same steps as the [BWA-MEM tutorial](/tools/bwa-mem/tutorial/)).

:::note
**Why duplicates exist:** library preparation copies each DNA fragment (PCR). Copies of one fragment give read pairs with identical start and end positions. Counting them as independent evidence overstates how sure you are of a variant. Duplicates are *marked* (a flag in the BAM file), not deleted.
:::

## Part 1: on the command line

### 1. Install the tools
```bash
mamba create -n align -c conda-forge -c bioconda bwa=0.7.19 samtools=1.22.1 picard=3.5.0
conda activate align
mkdir align && cd align
```

### 2. Get and align the reads
These are steps 2 to 4 of the BWA-MEM tutorial in one block; skip it if you have its `align` folder.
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
samtools flagstat HG002.bam | grep "primary mapped"
```
```text expect
41418 + 0 primary mapped (99.76% : N/A)
```

### 3. Mark the duplicates
```bash run
picard MarkDuplicates --INPUT HG002.bam --OUTPUT HG002.md.bam --METRICS_FILE HG002.md.metrics.txt
samtools index HG002.md.bam
samtools flagstat HG002.md.bam | grep "primary duplicates"
```
```text expect
202 + 0 primary duplicates
```
Picard finds the duplicates by the position of both ends of each pair (and of the single reads) and keeps the pair with the best base qualities as the original. The output has the same reads as the input, 202 of them now carry the duplicate flag.

### 4. Read the metrics
```bash run
awk -F'\t' '/^LIBRARY/ { getline; print "pairs examined: " $3; print "pair duplicates: " $7; print "optical duplicates: " $8; print "percent duplication: " $9 * 100 }' HG002.md.metrics.txt
```
```text expect
pairs examined: 20660
pair duplicates: 98
optical duplicates: 2
percent duplication: 0.4877
```
- **pair duplicates** are read pairs that copy another pair: 98 of 20,660, or 0.49 %.
- **optical duplicates** are a subset: clusters on the sequencer's flow cell so close that one cluster was read as two. Picard decides this from the position in the read name (`--OPTICAL_DUPLICATE_PIXEL_DISTANCE`, default 100; patterned flow cells need 2,500).
- The 202 flagged reads are 98 pairs (196 reads) and 6 single reads.

The duplication here is low. A PCR-amplified library with little starting DNA can easily reach 20 % or more.

### 5. Change one setting: remove the duplicates
```bash run
picard MarkDuplicates --INPUT HG002.bam --OUTPUT HG002.rm.bam --METRICS_FILE HG002.rm.metrics.txt --REMOVE_DUPLICATES true
samtools flagstat HG002.rm.bam | grep -E "primary duplicates|primary mapped"
```
```text expect
0 + 0 primary duplicates
41216 + 0 primary mapped (99.76% : N/A)
```
**Think about it:** 41,418 mapped reads became 41,216: the 202 duplicates are gone from the file, not just flagged. The metrics are the same. Marking is reversible and every later tool can choose to skip flagged reads; removing is not reversible. Most pipelines mark.

## Part 2: the same steps with Nextflow

### 1. Build the pipeline
In the [builder](https://builder.biodatum.io), add these from the list on the left: **Public reads (region)**, **BWA index**, **BWA mem**, **MarkDuplicates** and **samtools index**. Connect:

| From | To |
|---|---|
| public `reference` | bwa_index `fasta` |
| public `reference` | bwa_mem `fasta` |
| public `reads` | bwa_mem `reads` |
| bwa_index `index` | bwa_mem `index` |
| bwa_mem `bam` | picard_markduplicates `bam` |
| picard_markduplicates `bam` | samtools_index `bam` |

Leave **Nextflow** selected, press **Download → Download Project** and unzip it.

### 2. Run it
```bash
cd my-pipeline
export MAMBA_ALWAYS_YES=true
nextflow run main.nf -profile test,mamba
```

### 3. Compare with part 1
```bash
awk -F'\t' '/^LIBRARY/ { getline; print $3, $7, $8, $9 }' results/picard_markduplicates/HG002.md.metrics.txt
```
This should print `20660 98 2 0.004877`, the numbers of step 4.

### 4. Change the setting in the builder
Click **MarkDuplicates**, untick **Use default settings** and tick **Remove duplicates**. Download the project again, unzip it into a new folder and run: `samtools flagstat results/picard_markduplicates/HG002.md.bam` should show the numbers of step 5.

## If it fails
- **The run seems to hang while creating the environment:** `export MAMBA_ALWAYS_YES=true` first.
- **Your numbers differ:** check the versions of step 1.

## What next
[Measure the read depth](/tools/mosdepth/tutorial/) of this alignment, with and without the duplicates.
