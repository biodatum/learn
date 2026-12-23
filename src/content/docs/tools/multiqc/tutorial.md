---
title: "Tutorial: what does the whole run look like?"
description: Gather the numbers of an alignment (duplicates, depth, mapped reads) into one MultiQC report, by hand and with Nextflow.
---

You collect the output files of three tools into one report and read the numbers it puts side by side. You run it by hand, then as a Nextflow pipeline, and see that MultiQC reports only what it is given.

**You need:** a Linux terminal, internet access, `mamba` (or `conda`), Nextflow 25.04 or newer for part 2, and several GB of free disk.
**Time:** about 30 minutes.

**The data:** reads of HG002, a public reference human sample of [Genome in a Bottle](https://registry.opendata.aws/giab/) (NIST), from a 200,000-base region of chromosome 20, aligned and processed as in the [MarkDuplicates](/tools/markduplicates/tutorial/) and [mosdepth](/tools/mosdepth/tutorial/) tutorials.

## Part 1: on the command line

### 1. Install the tools
```bash
mamba create -n report -c conda-forge -c bioconda bwa=0.7.19 samtools=1.22.1 picard=3.5.0 mosdepth=0.3.14 multiqc=1.35
conda activate report
mkdir report && cd report
```

### 2. Make the files to report on
The alignment of the earlier tutorials, then the three summaries MultiQC will read: Picard's duplicate metrics, `mosdepth`'s depth summary and `samtools flagstat`.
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
mosdepth --no-per-base -t 4 HG002 HG002.md.bam
samtools flagstat HG002.md.bam > HG002.flagstat
ls HG002.md.metrics.txt HG002.mosdepth.summary.txt HG002.mosdepth.global.dist.txt HG002.flagstat
```
```text expect
HG002.flagstat
HG002.md.metrics.txt
HG002.mosdepth.global.dist.txt
HG002.mosdepth.summary.txt
```

### 3. Run MultiQC
```bash run
multiqc --force -n report -o multiqc HG002.md.metrics.txt HG002.mosdepth.summary.txt HG002.mosdepth.global.dist.txt HG002.flagstat > multiqc.log 2>&1
test -s multiqc/report.html && test -d multiqc/report_data && echo "report written"
```
```text expect
report written
```
MultiQC recognises each file by its content, not by its name, and puts them into one HTML report. Open `multiqc/report.html` in a browser: the first table has one row per sample.

### 4. Read the numbers
The same table is in `report_data/multiqc_general_stats.txt`:
```bash run
awk -F'\t' 'NR == 1 { for (i = 2; i <= NF; i++) h[i] = $i } NR == 2 { for (i = 2; i <= NF; i++) if (h[i] ~ /mean_coverage|PERCENT_DUP|mapped_passed$/) print h[i], $i }' multiqc/report_data/multiqc_general_stats.txt
```
```text expect
mosdepth-mean_coverage 0.09
picard_mark_duplicates-PERCENT_DUPLICATION 0.4877
samtools_flagstat-mapped_passed 0.041454
```
- **mean coverage 0.09:** mean depth over chromosome 20 (see the [mosdepth tutorial](/tools/mosdepth/tutorial/)).
- **PERCENT_DUPLICATION 0.4877:** the percent of duplicate pairs, from the Picard metrics.
- **mapped_passed 0.041454:** mapped reads in millions, from `samtools flagstat`.

These are the numbers of the individual tools, now in one table. With many samples the table has one row each, and an outlier is easy to see.

### 5. Change one setting: give it less
MultiQC reports only what it finds. Run it on the flagstat file alone:
```bash run
multiqc --force -n small -o multiqc_small HG002.flagstat > /dev/null 2>&1
for d in multiqc multiqc_small; do echo "$d: $(head -1 $d/*_data/multiqc_general_stats.txt | tr '\t' '\n' | grep -c PERCENT_DUPLICATION) duplicate columns"; done
```
```text expect
multiqc: 1 duplicate columns
multiqc_small: 0 duplicate columns
```
**Think about it:** the duplicate column simply is not there. MultiQC does not warn that a tool is missing, so a report that looks fine can lack a whole step. Check which tools appear before you read it.

## Part 2: the same steps with Nextflow

### 1. Build the pipeline
In the [builder](https://builder.biodatum.io), build the pipeline of the [mosdepth tutorial](/tools/mosdepth/tutorial/) and add **samtools flagstat** and **MultiQC**. Connect samtools_index `index` to flagstat `bai` and picard_markduplicates `bam` to flagstat `bam`. Connect these four to the MultiQC `reports` input: picard_markduplicates `metrics`, mosdepth `summary_txt`, mosdepth `global_txt` and flagstat `flagstat`. Leave **Nextflow** selected, press **Download → Download Project** and unzip it.

### 2. Run it
```bash
cd my-pipeline
export MAMBA_ALWAYS_YES=true
nextflow run main.nf -profile test,mamba
```

### 3. Compare with part 1
```bash
awk -F'\t' 'NR == 1 { for (i = 2; i <= NF; i++) h[i] = $i } NR == 2 { for (i = 2; i <= NF; i++) if (h[i] ~ /mean_coverage|PERCENT_DUP|mapped_passed$/) print h[i], $i }' results/multiqc/multiqc_data/multiqc_general_stats.txt
```
The three lines should be the same as in step 4. Open `results/multiqc/multiqc_report.html` too.

### 4. Change the setting in the builder
Remove the connection from picard_markduplicates `metrics` to MultiQC, download the project again, unzip it into a new folder and run: the duplicate column is gone, as in step 5.

## If it fails
- **The run seems to hang while creating the environment:** `export MAMBA_ALWAYS_YES=true` first.
- **The pipeline's table has one row per tool** instead of one row for HG002: you have a project from a builder older than 2026-12-21 (it did not clean the names `.bam` and `.flagstat`); download it again.
- **Your numbers differ:** check the versions of step 1.

## What next
Run the same report on your own alignments; with several samples the table lets you compare them. The [pipeline for short reads](https://builder.biodatum.io) in the builder's templates puts these steps together with trimming and variant calling.
