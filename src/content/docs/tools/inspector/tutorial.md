---
title: "Tutorial: can long reads find the errors in an assembly?"
description: Evaluate a bacterial genome and a damaged copy with Inspector and Nanopore reads, by hand and with Nextflow.
---

You map Nanopore reads back to a genome sequence and let Inspector report where they disagree with it. You do it for the *E. coli* reference and for a copy with known errors, then repeat it as a Nextflow pipeline and use fewer reads.

**You need:** a Linux terminal, internet access, `mamba` (or `conda`), Nextflow 25.04 or newer for part 2, and about 1 GB of free disk.
**Time:** about 20 minutes. Each Inspector run takes under a minute.

**The data:** all public, *E. coli* K-12 MG1655. The reference is NCBI NC_000913.3. The reads are 18,918 Oxford Nanopore reads (ENA run SRR7853503, about 22-fold coverage, an old and rather noisy chemistry). The damaged copy has 2,000 random base changes, a 10,000-base inversion at position 1,000,001 and a 5,000-base deletion at position 3,000,001.

## Part 1: on the command line

### 1. Install the tool
```bash
mamba create -n inspector -c conda-forge -c bioconda inspector=1.3.1
conda activate inspector
mkdir assembly-qc && cd assembly-qc
```

### 2. Get the data and make the damaged copy
```bash run
curl -s "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=nuccore&id=NC_000913.3&rettype=fasta&retmode=text" > ecoli.fa
curl -s https://raw.githubusercontent.com/biodatum/learn/main/scripts/make_damaged_assembly.py > make_damaged_assembly.py
python3 make_damaged_assembly.py ecoli.fa damaged.fa
curl -s https://ftp.sra.ebi.ac.uk/vol1/fastq/SRR785/003/SRR7853503/SRR7853503_1.fastq.gz > ont.fastq.gz
md5sum ont.fastq.gz | cut -c1-32
echo "reads: $(( $(zcat ont.fastq.gz | wc -l) / 4 ))"
```
```text expect
c53e187d623170df24438aae5f85cd00
reads: 18918
```
The checksum is the one the archive publishes for this file.

### 3. Run Inspector on both
```bash run
for g in ecoli damaged; do
    inspector.py -c $g.fa -r ont.fastq.gz --datatype nanopore -o inspector_$g -t 4 > /dev/null 2>&1
    echo "$g: $(grep '^Structural error' inspector_$g/summary_statistics | cut -f2) structural errors, QV $(awk '/^QV/{printf "%.1f", $2}' inspector_$g/summary_statistics)"
done
```
```text expect
ecoli: 0 structural errors, QV 32.1
damaged: 1 structural errors, QV 30.3
```
`--datatype nanopore` tells Inspector how to map the reads. The genome has to be longer than 10,000 bases to be evaluated.

### 4. Look at the structural error
```bash run
tail -n +2 inspector_damaged/structural_error.bed | cut -f1-6
```
```text expect
damaged	1000007	1010058	20	Inversion	Size=10051
```
The columns are the sequence, start, end, the number of reads that support it, the type and the size. Inspector found the inversion within 60 bases of where it was made, supported by 20 reads. It did **not** find the 5,000-base deletion: the damaged genome has simply lost a piece, and no read contradicts the junction strongly enough. [CRAQ](/tools/craq/tutorial/) does see it.

### 5. Look at the small errors
```bash run
for g in ecoli damaged; do echo "$g: $(grep '^Base substitution' inspector_$g/summary_statistics | cut -f2) base substitutions"; done
```
```text expect
ecoli: 582 base substitutions
damaged: 1780 base substitutions
```
The 2,000 substitutions we added show as about 1,200 more than the reference has (1,780 against 582). Most of the 582 in the reference are not errors in the genome but errors in the reads. The QV is lower than the one of [yak](/tools/yak/) (55 for the reference) for the same reason: it is computed from the noisy reads.

### 6. Change one setting: use fewer reads
Keep only the first 8,000 reads, about 6-fold coverage:
```bash run
zcat ont.fastq.gz | head -n 32000 | gzip > ont_small.fastq.gz
inspector.py -c damaged.fa -r ont_small.fastq.gz --datatype nanopore -o inspector_small -t 4 > /dev/null 2>&1
echo "depth $(grep -P '^Depth\t' inspector_small/summary_statistics | cut -f2 | awk '{printf "%.1f", $1}'), $(grep '^Structural error' inspector_small/summary_statistics | cut -f2) structural errors"
```
```text expect
depth 6.3, 0 structural errors
```
**Think about it:** the inversion is still in the genome, but at 6-fold coverage too few reads cross its ends, so Inspector reports nothing. No error found does not mean no error: look at the depth.

## Part 2: the same steps with Nextflow

### 1. Build the pipeline
In the [builder](https://builder.biodatum.io), add a **Samplesheet** and tick the columns `long_reads` and `assembly`. Add **Inspector** and connect samples `assembly` to inspector `assembly`, and samples `long_reads` to inspector `reads`. Leave **Nextflow** selected, press **Download → Download Project** and unzip it.

### 2. Write the samplesheet
```bash
cd my-pipeline
cat > samplesheet.csv <<EOF
sample,long_reads,assembly
reference,$PWD/../assembly-qc/ont.fastq.gz,$PWD/../assembly-qc/ecoli.fa
damaged,$PWD/../assembly-qc/ont.fastq.gz,$PWD/../assembly-qc/damaged.fa
EOF
```

### 3. Run it
```bash
export MAMBA_ALWAYS_YES=true
nextflow run main.nf -profile mamba --input samplesheet.csv
```

### 4. Compare with part 1
```bash
grep -H -E '^(Structural error|QV)' results/inspector/*.inspector.summary_statistics
cut -f1-5 results/inspector/damaged.inspector.structural_error.bed
```
The reference should show no structural error and QV 32.1, the damaged copy one and QV 30.3: the inversion at 1,000,007-1,010,058.

## If it fails
- **The run seems to hang while creating the environment:** `export MAMBA_ALWAYS_YES=true` first.
- **Your numbers differ:** check the version (`inspector.py --version`); this tutorial was written with 1.3.1.

## What next
[CRAQ](/tools/craq/tutorial/) also finds the deletion that Inspector missed, and [yak](/tools/yak/tutorial/) scores the same genomes from short-read k-mers.
