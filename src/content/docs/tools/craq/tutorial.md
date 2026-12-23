---
title: "Tutorial: where do the reads stop agreeing with the assembly?"
description: Find errors in a bacterial genome and a damaged copy with CRAQ, long and short reads, by hand and with Nextflow.
---

You map long and short reads to a genome sequence and let CRAQ look for places where many reads are cut off at the same position. You do it for the *E. coli* reference and for a copy with known errors, then repeat it as a Nextflow pipeline and ask for more evidence.

**You need:** a Linux terminal, internet access, `mamba` (or `conda`), Nextflow 25.04 or newer for part 2, and about 1 GB of free disk.
**Time:** about 25 minutes. Each CRAQ run takes a few minutes.

**The data:** all public, *E. coli* K-12 MG1655: the reference (NCBI NC_000913.3), 18,918 Nanopore reads (ENA SRR7853503) and the first 200,000 Illumina read pairs of ENA DRR171213. The damaged copy has 2,000 base changes, a 10,000-base inversion at position 1,000,001 and a 5,000-base deletion at position 3,000,001.

## Part 1: on the command line

### 1. Install the tool
```bash
mamba create -n craq -c conda-forge -c bioconda craq=1.0.9
conda activate craq
mkdir assembly-qc && cd assembly-qc
```

### 2. Get the data and make the damaged copy
```bash run
curl -s "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=nuccore&id=NC_000913.3&rettype=fasta&retmode=text" > ecoli.fa
curl -s https://raw.githubusercontent.com/biodatum/learn/main/scripts/make_damaged_assembly.py > make_damaged_assembly.py
python3 make_damaged_assembly.py ecoli.fa damaged.fa
curl -s https://ftp.sra.ebi.ac.uk/vol1/fastq/SRR785/003/SRR7853503/SRR7853503_1.fastq.gz > ont.fastq.gz
ena=https://ftp.sra.ebi.ac.uk/vol1/fastq/DRR171/DRR171213
for r in 1 2; do curl -s $ena/DRR171213_$r.fastq.gz | zcat | head -n 800000 | gzip > ill_R$r.fastq.gz; done
echo "long reads: $(( $(zcat ont.fastq.gz | wc -l) / 4 )), short read pairs: $(( $(zcat ill_R1.fastq.gz | wc -l) / 4 ))"
```
```text expect
long reads: 18918, short read pairs: 200000
```

### 3. Run CRAQ on both
```bash run
for g in ecoli damaged; do
    craq -g $g.fa -sms ont.fastq.gz -ngs ill_R1.fastq.gz,ill_R2.fastq.gz -x map-ont -t 4 -D craq_$g > craq_$g.log 2>&1
    echo "$g: AQI $(sed -n 3p craq_$g/runAQI_out/out_final.Report | grep -o '([0-9.]*)' | tr -d '()' | awk '{printf "%.1f ", $1}')"
done
```
```text expect
ecoli: AQI 93.7 100.0
damaged: AQI 91.7 65.0
```
- `-sms` takes the long reads and `-ngs` the short reads (the two files of a pair, separated by a comma). `-x map-ont` says the long reads are Nanopore. CRAQ maps the reads itself.
- The two numbers are the regional and the structural assembly quality index (R-AQI, S-AQI). 100 is best.

The structural index falls from 100 to 65 for the damaged copy; the regional one barely moves.

### 4. Look at the errors
```bash run
for g in ecoli damaged; do echo "$g: $(wc -l < craq_$g/runAQI_out/strER_out/out_final.CSE.bed) structural, $(wc -l < craq_$g/runAQI_out/locER_out/out_final.CRE.bed) regional"; done
cut -f1-3 craq_damaged/runAQI_out/strER_out/out_final.CSE.bed
cut -f1-3 craq_damaged/runAQI_out/locER_out/out_final.CRE.bed
```
```text expect
ecoli: 0 structural, 3 regional
damaged: 2 structural, 4 regional
damaged	1000001	1000002
damaged	1010000	1010001
damaged	1	1
damaged	1300694	1300694
damaged	3000000	3000000
damaged	4636652	4636652
```
- The two **structural** errors (CSE) are the two ends of the inversion, at 1,000,001 and 1,010,000.
- The **regional** errors (CRE) include the deletion at 3,000,000, the one error that [Inspector](/tools/inspector/tutorial/) missed. Position 1 and the last position are the ends of the sequence, where reads cannot map across: every genome has them. Position 1,300,694 is flagged in the damaged copy but we did not change anything there. CRAQ gives candidates, not proof; look at the reads before you correct anything.

### 5. Change one setting: ask for more evidence
By default CRAQ needs 2 clipped reads of each kind to report an error. Ask for 10:
```bash run
craq -g damaged.fa -sms ont.fastq.gz -ngs ill_R1.fastq.gz,ill_R2.fastq.gz -x map-ont -sn 10 -ln 10 -t 4 -D craq_strict > craq_strict.log 2>&1
echo "$(wc -l < craq_strict/runAQI_out/strER_out/out_final.CSE.bed) structural, AQI $(sed -n 3p craq_strict/runAQI_out/out_final.Report | grep -o '([0-9.]*)' | tr -d '()' | awk '{printf "%.1f ", $1}')"
```
```text expect
0 structural, AQI 87.9 100.0
```
**Think about it:** the inversion is still there, but the structural score is now a perfect 100. With about 25-fold short-read and 22-fold long-read coverage, fewer than 10 reads are clipped at each end of the inversion, so a strict threshold hides it. A stricter setting removes false alarms and real errors alike.

## Part 2: the same steps with Nextflow

### 1. Build the pipeline
In the [builder](https://builder.biodatum.io), add a **Samplesheet** and tick `reads`, `long_reads` and `assembly`. Add **CRAQ** and connect samples `assembly` to `assembly`, `long_reads` to `long_reads` and `reads` to `short_reads`. Leave **Nextflow** selected, press **Download → Download Project** and unzip it.

### 2. Write the samplesheet
Use real files (not symbolic links with another name, see below):
```bash
cd my-pipeline
cat > samplesheet.csv <<EOF
sample,fastq_1,fastq_2,long_reads,assembly
reference,$PWD/../assembly-qc/ill_R1.fastq.gz,$PWD/../assembly-qc/ill_R2.fastq.gz,$PWD/../assembly-qc/ont.fastq.gz,$PWD/../assembly-qc/ecoli.fa
damaged,$PWD/../assembly-qc/ill_R1.fastq.gz,$PWD/../assembly-qc/ill_R2.fastq.gz,$PWD/../assembly-qc/ont.fastq.gz,$PWD/../assembly-qc/damaged.fa
EOF
```

### 3. Run it
```bash
export MAMBA_ALWAYS_YES=true
nextflow run main.nf -profile mamba --input samplesheet.csv --outdir results
```

### 4. Compare with part 1
```bash
for g in reference damaged; do sed -n 3p results/craq/$g.craq.out_final.Report; done
cut -f1-3 results/craq/damaged.craq.out_final.CSE.bed
```
The scores and the two structural errors should be the same as in steps 3 and 4.

### 5. Change the setting in the builder
Click **CRAQ**, untick **Use default settings** and set both **Min. clipped short reads** and **Min. clipped long reads** to 10. Download the project again, unzip it into a new folder and run: no structural error, as in step 5.

## If it fails
- **`genome.fa is not found`:** a file in the samplesheet is a symbolic link whose name differs from its target. CRAQ links its inputs by the target's name. Point the samplesheet at the real files.
- **The run seems to hang while creating the environment:** `export MAMBA_ALWAYS_YES=true` first.
- **Your numbers differ:** check the version (`craq -h | head`); this tutorial was written with 1.0.9.

## What next
Compare with [Inspector](/tools/inspector/tutorial/) (long reads only) and [yak](/tools/yak/tutorial/) (short-read k-mers) on the same genomes: each sees something the others miss.
