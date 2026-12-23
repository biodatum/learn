---
title: "Tutorial: how many base errors does an assembly have?"
description: Measure the consensus quality of a bacterial genome with yak, by hand and with Nextflow, and see what too little data does.
---

You measure how accurate the bases of a genome sequence are, by comparing its k-mers with those of independent short reads. You do it for the *E. coli* reference genome and for a copy into which you put 2,000 errors, then repeat it as a Nextflow pipeline and change one thing.

**You need:** a Linux terminal, internet access, `mamba` (or `conda`), Nextflow 25.04 or newer for part 2, and about 1 GB of free disk.
**Time:** about 20 minutes. Every step takes seconds.

**The data:** all public. The reference is *E. coli* K-12 MG1655 (NCBI NC_000913.3, 4.6 million bases). The reads are Illumina MiSeq reads of the same strain (ENA run DRR171213); you take the first 200,000 read pairs, about 25 times the genome length.

:::note
A **k-mer** is a stretch of k bases (here 31). A base error in an assembly creates up to 31 k-mers that no real read contains. `yak` counts the k-mers of the reads and asks how many k-mers of the assembly are missing from them.
:::

## Part 1: on the command line

### 1. Install the tool
```bash
mamba create -n yak -c conda-forge -c bioconda yak=0.1
conda activate yak
mkdir assembly-qc && cd assembly-qc
```

### 2. Get the reference and the reads
```bash run
curl -s "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=nuccore&id=NC_000913.3&rettype=fasta&retmode=text" > ecoli.fa
ena=https://ftp.sra.ebi.ac.uk/vol1/fastq/DRR171/DRR171213
for r in 1 2; do curl -s $ena/DRR171213_$r.fastq.gz | zcat | head -n 800000 | gzip > ill_R$r.fastq.gz; done
echo "reference bases: $(grep -v '>' ecoli.fa | tr -d '\n' | wc -c)"
echo "read pairs: $(( $(zcat ill_R1.fastq.gz | wc -l) / 4 ))"
```
```text expect
reference bases: 4641652
read pairs: 200000
```
Only the beginning of each read file is downloaded: `head` stops the download once it has 200,000 reads.

### 3. Make a damaged copy
A real assembly has errors, but you do not know where. So you make a copy with known ones: 2,000 random base changes, a 10,000-base inversion and a 5,000-base deletion. The script is [in the Biodatum Learn repository](https://github.com/biodatum/learn/blob/main/scripts/make_damaged_assembly.py).
```bash run
curl -s https://raw.githubusercontent.com/biodatum/learn/main/scripts/make_damaged_assembly.py > make_damaged_assembly.py
python3 make_damaged_assembly.py ecoli.fa damaged.fa
echo "damaged bases: $(grep -v '>' damaged.fa | tr -d '\n' | wc -c)"
```
```text expect
damaged bases: 4636652
```
The copy is 5,000 bases shorter because of the deletion.

### 4. Count the k-mers of the reads
```bash run
yak count -b 32 -t 4 -o reads.yak <(zcat ill_R1.fastq.gz ill_R2.fastq.gz) <(zcat ill_R1.fastq.gz ill_R2.fastq.gz) 2> count.log
test -s reads.yak && echo "k-mer table written"
```
```text expect
k-mer table written
```
- `-b 32` sets the size of a Bloom filter, which `yak` uses to leave out k-mers seen once (most of them are sequencing errors). The default, 37, is meant for human genomes and needs about 16 GB of memory.
- The reads are given twice on purpose: with a Bloom filter `yak` reads its first input to build the filter and its second to count.

### 5. Score the two genomes
```bash run
for g in ecoli damaged; do echo -n "$g: "; yak qv -t 4 -l 100000 reads.yak $g.fa 2> /dev/null | grep '^QV'; done
```
```text expect
ecoli: QV	55.410	56.373
damaged: QV	33.621	33.628
```
The two numbers after `QV` are the quality without and with a correction for the errors that are in the reads themselves (higher is better). **QV 30 means one error in 1,000 bases, QV 40 one in 10,000, QV 50 one in 100,000.**

The reference scores about 55. The damaged copy scores about 34: 2,000 errors in 4.6 million bases is 1 in 2,300, QV 33.6, which is what `yak` found. It does not tell you *where* the errors are, nor see the inversion and the deletion, which add only a few k-mers.

:::note
`-l 100000` skips sequences shorter than 100,000 bases; a whole bacterial genome is much longer.
:::

### 6. Change one setting: use less data
Keep only the first 25,000 read pairs, about 3 times the genome length:
```bash run
for r in 1 2; do zcat ill_R$r.fastq.gz | head -n 100000 | gzip > small_R$r.fastq.gz; done
yak count -b 32 -t 4 -o small.yak <(zcat small_R1.fastq.gz small_R2.fastq.gz) <(zcat small_R1.fastq.gz small_R2.fastq.gz) 2> /dev/null
for g in ecoli damaged; do echo -n "$g: "; yak qv -t 4 -l 100000 small.yak $g.fa 2> /dev/null | grep '^QV'; done
```
```text expect
ecoli: QV	17.746	-1.000
damaged: QV	17.635	-1.000
```
**Think about it:** the two genomes now look equally bad, and both much worse than before. With 3-fold coverage, many real k-mers of the genome were simply never sequenced, and `yak` counts every missing k-mer as an error. The `-1.000` means it could not correct for this. A low QV can mean a poor assembly or too few reads; check the read depth before you trust the number.

## Part 2: the same steps with Nextflow

### 1. Build the pipeline
In the [builder](https://builder.biodatum.io), add a **Samplesheet** and tick the columns `reads` and `assembly`. Add **yak count** and **yak QV**. Connect:

| From | To |
|---|---|
| samples `reads` | yak_count `reads` |
| samples `assembly` | yak_qv `assembly` |
| yak_count `yak` | yak_qv `yak` |

Click **yak count**, untick **Use default settings** and set **Bloom filter bits** to 32. Click **yak QV** and set **Min. sequence length** to 100000. Leave **Nextflow** selected, press **Download → Download Project** and unzip it.

### 2. Write the samplesheet
One line per genome, with the full paths of the files from part 1 (adjust `$PWD`):
```bash
cd my-pipeline
cat > samplesheet.csv <<EOF
sample,fastq_1,fastq_2,assembly
reference,$PWD/../assembly-qc/ill_R1.fastq.gz,$PWD/../assembly-qc/ill_R2.fastq.gz,$PWD/../assembly-qc/ecoli.fa
damaged,$PWD/../assembly-qc/ill_R1.fastq.gz,$PWD/../assembly-qc/ill_R2.fastq.gz,$PWD/../assembly-qc/damaged.fa
EOF
```

### 3. Run it
```bash
export MAMBA_ALWAYS_YES=true
nextflow run main.nf -profile mamba --input samplesheet.csv
```

### 4. Compare with part 1
```bash
grep -H '^QV' results/yak_qv/*.qv.txt
```
This should show the numbers of step 5: 55.410 (56.373 corrected) for `reference` and 33.621 (33.628) for `damaged`.

## If it fails
- **The run seems to hang while creating the environment:** `export MAMBA_ALWAYS_YES=true` first.
- **The run stops for lack of memory:** `yak count` with the default of 37 filter bits needs about 16 GB; check that you set it to 32.
- **Your numbers differ:** check the version (`yak version`); this tutorial was written with 0.1.

## What next
Compare with [Inspector](/tools/inspector/tutorial/) (long reads) and [CRAQ](/tools/craq/tutorial/) (where the reads clip) on the same genomes: they show where the errors are.
