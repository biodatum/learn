---
title: "Tutorial: where does each read come from?"
description: Align real human reads by hand and with Nextflow, change one setting, and compare.
---

You align real human reads to chromosome 20 with `bwa mem`, mark duplicates, then run the same steps as a Nextflow pipeline and change one setting.

**You need:** a Linux terminal, internet access, `mamba` (or `conda`), Nextflow 25.04 or newer for part 2, and several GB of free disk.
**Time:** about 30 minutes. Building the index takes under a minute; the other steps take seconds.

**The data:** reads of HG002, a public reference human sample of [Genome in a Bottle](https://registry.opendata.aws/giab/) (NIST). You download only the reads of a 200,000 base region, about 30 per position.

:::note
These reads were selected because an earlier alignment had put them in this region. They therefore align better than fresh data from a sequencer would.
:::

## Part 1: on the command line

### 1. Install the tools
```bash
mamba create -n align -c conda-forge -c bioconda bwa=0.7.19 samtools=1.22.1 picard=3.5.0
conda activate align
mkdir align && cd align
```

### 2. Get the reference and the reads
`samtools` can read a part of a large file over the internet, using its index. It saves the index files into your folder.

```bash run
giab=https://giab.s3.amazonaws.com
samtools faidx $giab/release/references/GRCh38/GCA_000001405.15_GRCh38_no_alt_analysis_set.fasta.gz chr20 > chr20.fa

bam=$giab/data/AshkenazimTrio/HG002_NA24385_son/NIST_HiSeq_HG002_Homogeneity-10953946/NHGRI_Illumina300X_AJtrio_novoalign_bams/HG002.GRCh38.60x.1.bam
samtools view -b --subsample 0.5 --subsample-seed 7 "$bam" chr20:10000000-10200000 \
    | samtools collate -u -O - collate_tmp \
    | samtools fastq -1 HG002_R1.fastq.gz -2 HG002_R2.fastq.gz -0 /dev/null -s /dev/null -n -
echo "read pairs: $(( $(zcat HG002_R1.fastq.gz | wc -l) / 4 ))"
```
```text expect
read pairs: 20758
```
- `chr20:10000000-10200000` is the region.
- `--subsample 0.5` keeps half of the read pairs; the seed makes it the same half every time.
- `collate` puts the two reads of each pair next to each other, and `fastq` writes them to two files.

### 3. Index the reference
```bash run
mkdir -p bwa
bwa index -p bwa/chr20 chr20.fa
```
The index is built once per reference. For a whole human genome it takes hours.

### 4. Align and sort
```bash run
bwa mem -t 4 -R '@RG\tID:HG002\tSM:HG002\tPL:ILLUMINA' bwa/chr20 HG002_R1.fastq.gz HG002_R2.fastq.gz \
    | samtools sort --threads 4 -o HG002.bam -
samtools flagstat HG002.bam | grep -E "primary mapped|properly paired"
```
```text expect
41418 + 0 primary mapped (99.76% : N/A)
41224 + 0 properly paired (99.30% : N/A)
```
`-R` adds a read group: it records which sample the reads belong to. `-t 4` uses four threads.

### 5. Mark duplicates
```bash run
picard MarkDuplicates --INPUT HG002.bam --OUTPUT HG002.md.bam --METRICS_FILE HG002.md.metrics.txt
samtools index HG002.md.bam
samtools flagstat HG002.md.bam | grep "primary duplicates"
```
```text expect
202 + 0 primary duplicates
```

### 6. Look at the result
```bash run
samtools coverage -r chr20:10000000-10200000 HG002.md.bam | cut -f4,6,7,9
samtools view -F 0x904 HG002.md.bam \
    | awk '{ if ($5 == 60) a++; else if ($5 >= 30) b++; else c++ } END { print "MAPQ 60: " a; print "MAPQ 30-59: " b; print "MAPQ below 30: " c }'
```
```text expect
numreads	coverage	meandepth	meanmapq
41197	99.983	30.3374	59.8
MAPQ 60: 41033
MAPQ 30-59: 301
MAPQ below 30: 84
```
The first table gives the number of reads, the share of the region covered, the mean depth and the mean mapping quality. Almost all reads have the highest mapping quality: this is an easy part of the genome.

### 7. Change one setting
`bwa mem` starts each alignment from an exact match, the *seed*, of at least `-k` bases (default 19). Demand 80:
```bash run
bwa mem -t 4 -k 80 -R '@RG\tID:HG002\tSM:HG002\tPL:ILLUMINA' bwa/chr20 HG002_R1.fastq.gz HG002_R2.fastq.gz 2> k80.log \
    | samtools sort -o k80.bam -
samtools flagstat k80.bam | grep -E "primary mapped|properly paired"
```
```text expect
40695 + 0 primary mapped (98.02% : N/A)
40256 + 0 properly paired (96.97% : N/A)
```
**Think about it:** which reads can no longer be aligned? A read of 148 bases needs 80 in a row that match exactly, so reads with a real variant or a sequencing error in the wrong place are lost. A strict setting can remove the very reads you care about.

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

Leave the region and the fraction as they are. Leave **Nextflow** selected, press **Download → Download Project** and unzip it next to your `align` folder.

### 2. Run it
```bash
cd my-pipeline
export MAMBA_ALWAYS_YES=true
nextflow run main.nf -profile test,mamba
```
The pipeline downloads the same data, so you do not need a samplesheet. The first run also installs the software.

### 3. Compare with part 1
```bash
samtools view results/bwa_mem/HG002.bam | md5sum
samtools view ../align/HG002.bam | md5sum
```
The two checksums should be identical: the same alignments. (`samtools view` without `-h` leaves out the header, which records the commands and so differs.)

### 4. Change the setting in the builder
Click **bwa_mem**, untick **Use default settings** and set **Min. seed length** to 80. Download the project again, unzip it into a new folder and run. `samtools flagstat results/bwa_mem/HG002.bam` should give the numbers of step 7.

## If it fails
- **The run seems to hang while creating the environment:** `export MAMBA_ALWAYS_YES=true` first.
- **`samtools faidx` or `view` cannot open the address:** check your connection or proxy. The files are on Amazon's public data service.
- **Your numbers differ:** check the tool versions; this tutorial was written with those of step 1.

## What next
[Call variants from this alignment](/tools/haplotypecaller/tutorial/) and check how many are right.
