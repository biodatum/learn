---
title: MultiQC
description: Gather the quality-control output of many tools and samples into one report.
---

Reads the summary files of many tools (fastp, FastQC, samtools, Picard, mosdepth and others) for many samples and builds one interactive HTML report and a table of the numbers.

[Tutorial: what does the whole run look like?](/tools/multiqc/tutorial/)

## When to use it
- At the end of a pipeline, to see all samples and all quality checks in one place.
- To compare samples and find the one that differs.

## When not to use it
- To do the quality control itself: MultiQC only gathers what other tools wrote.
- For a single number you need in a script: read the tool's own file or the `multiqc_general_stats.txt` table.

## Reference
<!-- generated: start -->
| | |
|---|---|
| Version | 1.35 |
| Tool licence | GPL-3.0-or-later |
| Documentation | https://docs.seqera.io/multiqc/ |
| Publication | https://doi.org/10.1093/bioinformatics/btw354 |
| Pipeline step | [multiqc](https://github.com/biodatum/biodatum-pipeline-builder/tree/3b34a9b3b3458c0c94ae3d3ddec2417f61d6412f/spec/tools/multiqc) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Static plots only | `--flat` | off | Plots as images. |

### Script the pipeline runs (default settings)
The same script for Nextflow and Snakemake; the variables above it are set by the pipeline.
```bash
# multiqc: multiqc 1.35
SAMPLE=''
PREFIX="multiqc"
THREADS=1
MEMORY_MB=6000
ARGS=''
IN_REPORTS=in/reports
# in/reports holds: picard_markduplicates.metrics, mosdepth.summary_txt, mosdepth.global_txt, samtools_flagstat.flagstat

# Suffixes removed from sample names, so that the reports of one sample share a row.
multiqc --force \
    --cl-config 'fn_clean_exts: [".gz", ".fastq", ".fq", "_fastqc", ".fastp.json", ".md.metrics", ".metrics.txt", ".mosdepth", ".bam", ".flagstat", "_NanoStats"]' \
    --cl-config 'fn_clean_trim: []' \
    $ARGS "$IN_REPORTS"
```
<!-- generated: end -->

## Inputs and outputs
- **Input:** the output files of the tools it supports, found by their content.
- **Output:** `multiqc_report.html`, and a `multiqc_data` folder with the same tables as text files (for example `multiqc_general_stats.txt`).

## How to read the output
- **General statistics table:** one row per sample, columns from every tool that was found. Start there.
- **Sections per tool:** the plots; an outlier sample stands out against the others.

## Common pitfalls
- **A missing tool is not reported.** If the files are not found or not recognised the section is simply absent.
- **Sample names come from file names.** Tools that name a sample differently produce separate rows; the builder cleans the common file endings (`.bam`, `.flagstat`, `.md.metrics`, `.mosdepth`, ...), and you can add your own.
- **Two files with the same sample name overwrite each other**, so with several samples keep the names unique.
