---
title: "Tutorial: what does trimming do to your reads?"
description: Run fastp by hand and with Nextflow, change one setting, and compare.
---

You run `fastp` twice on the same reads, first by hand on the command line and then as a Nextflow pipeline, change one setting, and compare.

**You need:** a Linux terminal, internet access, `mamba` (or `conda`), Nextflow 25.04 or newer for part 2, and a few GB of free disk.
**Time:** about 20 minutes. The `fastp` runs themselves take seconds.

**The data:** 50,000 read pairs of the bacterium *Bacteroides fragilis* from [nf-core/test-datasets](https://github.com/nf-core/test-datasets) (MIT).

## Part 1: on the command line

### 1. Install fastp
```bash
mamba create -n fastp -c conda-forge -c bioconda fastp=1.4.0
conda activate fastp
```

### 2. Get the reads
```bash run
base=https://raw.githubusercontent.com/nf-core/test-datasets/3583d74fdd71dc978b5f6d241adb567e6d0251fe/data/genomics/prokaryotes/bacteroides_fragilis/illumina/fastq
curl -fsSL -o bfra_R1.fastq.gz $base/test1_1.fastq.gz
curl -fsSL -o bfra_R2.fastq.gz $base/test1_2.fastq.gz
zcat bfra_R1.fastq.gz | head -4
zcat bfra_R1.fastq.gz | wc -l
```
A FASTQ read takes four lines: name, bases, `+`, and one quality character per base. The last number is the number of lines in the first file: divide by 4 to get its reads.

### 3. Trim and filter
```bash run
fastp \
    --in1 bfra_R1.fastq.gz --in2 bfra_R2.fastq.gz \
    --out1 bfra_R1.fastp.fastq.gz --out2 bfra_R2.fastp.fastq.gz \
    --json bfra.fastp.json --html bfra.fastp.html \
    --thread 2 --detect_adapter_for_pe \
    2> bfra.fastp.log
```
`--in1/--in2` are the two files of the pair, `--out1/--out2` the trimmed reads, and `2>` saves the log, which fastp writes to the error stream.

### 4. Read the result
```bash run
grep -A5 "^Filtering result" bfra.fastp.log
grep "Q30 bases" bfra.fastp.log
```
```text expect
Filtering result:
reads passed filter: 99594
reads failed due to low quality: 406
reads failed due to too many N: 0
reads failed due to too short: 0
reads failed due to adapter dimer: 0
Q30 bases: 5814382(92.2918%)
Q30 bases: 5688358(90.2914%)
Q30 bases: 5791112(92.3016%)
Q30 bases: 5678294(90.5034%)
```
The four Q30 lines are: read 1 and read 2 before filtering, then read 1 and read 2 after.

- Of 100,000 reads, 99,594 passed and 406 were dropped for low quality.
- Q30 hardly changed: these reads were good to begin with.

Open `bfra.fastp.html` in a browser and look at the quality curves along the reads.

### 5. Change one setting
`--cut_right` moves a window along each read and removes everything from the first window whose mean quality is below Q20.
```bash run
fastp \
    --in1 bfra_R1.fastq.gz --in2 bfra_R2.fastq.gz \
    --out1 cut_R1.fastq.gz --out2 cut_R2.fastq.gz \
    --json cut.fastp.json --html cut.fastp.html \
    --thread 2 --detect_adapter_for_pe --cut_right \
    2> cut.fastp.log
grep -A5 "^Filtering result" cut.fastp.log
grep "Q30 bases" cut.fastp.log
```
```text expect
Filtering result:
reads passed filter: 95960
reads failed due to low quality: 90
reads failed due to too many N: 0
reads failed due to too short: 3892
reads failed due to adapter dimer: 58
Q30 bases: 5814382(92.2918%)
Q30 bases: 5688358(90.2914%)
Q30 bases: 5510165(94.2817%)
Q30 bases: 5446251(94.1149%)
```
Now 95,960 reads pass. Q30 after filtering is higher, and you paid for it with reads and bases: 3,892 reads became too short.

**Think about it:** is the cleaner data worth the loss? It depends on what you do next.

## Part 2: the same step with Nextflow
By hand you typed one command for one sample. Nextflow runs it for every sample in a samplesheet, installs the right version and keeps a record.

### 1. Build the pipeline
In the [builder](https://builder.biodatum.io): add **Samplesheet**, add **fastp**, and connect `reads` to `reads`. Leave **Nextflow** selected, press **Download → Download Project** and unzip it.

### 2. Run it
```bash
cd my-pipeline
export MAMBA_ALWAYS_YES=true
nextflow run main.nf -profile test,mamba
```
The test profile runs two samples: `bfra`, your data from part 1, and a human sample (`human1`). The first run also installs the software.

### 3. Compare with part 1
```bash
ls results/fastp
zcat results/fastp/bfra_R1.fastp.fastq.gz | md5sum
zcat ../bfra_R1.fastp.fastq.gz | md5sum      # your file from part 1; adjust the path
```
The two checksums should be identical: the pipeline ran the same tool with the same settings. You can read the exact command in `modules/fastp/resources/usr/bin/fastp.sh` of your project.

### 4. Change the setting in the builder
Click the **fastp** step, untick **Use default settings** and tick **Cut at first bad window**. Download the project again, unzip it into a new folder and run it. `results/fastp/bfra.fastp.log` should show the 95,960 passing reads of part 1.

## If it fails
- **The run seems to hang while creating the environment:** `export MAMBA_ALWAYS_YES=true` first.
- **`mamba: command not found`:** try `-profile test,conda` (not tested for this tutorial).
- **Your numbers differ:** check `fastp --version`; this tutorial was written with 1.4.0.

## What next
Run the same two settings on your own reads and compare the two reports. Then read the [fastp page](/tools/fastp/) for the other settings.
