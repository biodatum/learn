# Plan: learn pages for yak, CRAQ and Inspector (decided 2026-12-21: bacterial genome)

## Data (all public, E. coli K-12 MG1655)
| What | Source | Note |
|---|---|---|
| Illumina MiSeq 2x300 | ENA DRR171213 (`ftp.sra.ebi.ac.uk/vol1/fastq/DRR171/DRR171213/DRR171213_{1,2}.fastq.gz`) | first 200,000 pairs (800,000 lines) = about 25x; streamed with `zcat \| head`, so only the start is downloaded |
| Nanopore MinION (old chemistry, noisy) | ENA SRR7853503 (`.../SRR785/003/SRR7853503/SRR7853503_1.fastq.gz`, 97 MB, md5 c53e187d623170df24438aae5f85cd00) | about 22x, 18,918 reads |
| Reference | NCBI nuccore NC_000913.3 via efetch (4,641,652 bp) | |
| Damaged copy | `scripts/make_damaged_assembly.py` | 2,000 substitutions, 10 kb inversion (1,000,001-1,010,000), 5 kb deletion (3,000,001-3,005,000) |

## Results by hand (2026-12-21; scratch `/mnt/scratch/biodatum-pipeline-builder/learn-runs/bact/`)
| Tool | Reference | Damaged |
|---|---|---|
| yak 0.1 (`count -b32`, `qv -l 100000`) | QV 55.4 (56.4 calibrated) | QV 33.6 (2,000 / 4.64 Mb = 4.3e-4 expected) |
| Inspector 1.3.1 (`--datatype nanopore`, 31 s) | 0 structural errors, 582 substitutions, QV 32.1 | 1 inversion 1,000,007-1,010,058 (20 reads), misses the 5 kb deletion, 1,780 substitutions, QV 30.3 |
| CRAQ 1.0.9 (minimap2 map-ont + bwa mem BAMs) | 0 CSE, 3 CRE, R-AQI 93.7 / S-AQI 100 | CSE at 1,000,001, 1,010,000; CRE at 1, 1,300,694, 3,000,000, 4,636,652; R-AQI 91.7 / S-AQI 65.0 |
Teaching points: the three tools see different things (yak = base errors, Inspector = long-read based, CRAQ = clipping); Inspector's QV is read-based and low because the reads are noisy, not comparable with yak's k-mer QV; Inspector misses the deletion.
On small data yak may warn "failed to estimate the calibrated QV" (human 200 kb slice test): it then prints the raw value.

## To do
1. Builder: public dataset `ecoli` (reads, long_reads, reference, damaged assembly) as a node or `public` option; local modules for the ENA/NCBI downloads (md5 check) and the damage script; generator, validator, editor, tests, Tested records.
2. Learn: three tool pages + tutorials (by hand, Nextflow, change one setting), `pipelines/<tool>.json`, `PAGES` in `scripts/tool-reference.ts`, links in the builder's `catalogue/learn.json`.
3. yak `-b32` (not the default 37, which needs 16 GB); keep the tutorial on a laptop (< 2 GB RAM).

## Status 2026-12-21 (end of session)
Decision: the Nextflow part of each tutorial uses the builder's existing **samplesheet node** (columns reads / long_reads / assembly) pointed at the files of the by-hand part; no builder change needed. `pipelines/yak.json`, `inspector.json`, `craq.json` are written and were run for real (generated project, `-profile mamba`, 2 samples: reference and damaged, scratch `learn-runs/bact/nf_*`): yak QV 55.410 / 33.621 and Inspector (0 / 1 inversion 1,000,007-1,010,058) are identical to the by-hand numbers; CRAQ ran to completion (results not yet compared with the by-hand run).
Pitfall found: CRAQ names its linked inputs after the symlink target, so a samplesheet file that is a symlink with another name breaks it (use real files or hard links).
yak change-one-setting: first 25,000 / 50,000 / 100,000 read pairs give QV 17.7 (ref) / 17.6 (damaged), 24.6 / 24.1, 37.9 / 32.3: with too little data the damage cannot be seen. k-mer size 21/31 changes little.
Still to do: the three `tutorial.md` + `index.md` pages (yak first; data prep = NCBI efetch NC_000913.3, ENA DRR171213 head, damage script), `PAGES` in `scripts/tool-reference.ts`, run `tests/tutorial.ts`, then add the links to the builder's `catalogue/learn.json` (that is what puts the hats on the cards) and bump the pins.
