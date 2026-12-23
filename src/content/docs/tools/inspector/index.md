---
title: Inspector
description: Evaluate an assembly with long reads, without a reference.
---

Maps long reads back to an assembly and reports structural errors (expansions, collapses, inversions, haplotype switches) and small errors, with a read-based quality value.

[Tutorial: can long reads find the errors in an assembly?](/tools/inspector/tutorial/)

## When to use it
- To check a long-read assembly against the reads it came from, or against other long reads of the same individual, when no reference is available.
- To find large errors (from about 50 bases) in specific places.

## When not to use it
- To get a base-accuracy number comparable between projects: the quality value depends on the read accuracy (see the pitfalls). Use [yak](/tools/yak/) with short reads for that.
- For contigs shorter than 10 kb: they are skipped by default.

## Reference
<!-- generated: start -->
| | |
|---|---|
| Version | 1.3.1 |
| Tool licence | MIT |
| Documentation | https://github.com/ChongLab/Inspector#readme |
| Publication | https://doi.org/10.1186/s13059-021-02527-4 |
| Pipeline step | [inspector](https://github.com/biodatum/biodatum-pipeline-builder/tree/3b34a9b3b3458c0c94ae3d3ddec2417f61d6412f/spec/tools/inspector) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Min. contig length | `--min_contig_length` | 10000 | Shorter contigs are not evaluated. |
| Min. contig for assembly errors | `--min_contig_length_assemblyerror` | 1000000 | Contigs checked for large errors. |
| Min. assembly error size | `--min_assembly_error_size` | 50 | Smaller events are counted as small-scale errors. |

### Script the pipeline runs (default settings)
The same script for Nextflow and Snakemake; the variables above it are set by the pipeline.
```bash
# inspector: inspector 1.3.1
PREFIX="${SAMPLE}"
THREADS=8
MEMORY_MB=30000
ARGS=''
IN_ASSEMBLY="$ASSEMBLY"
IN_READS="$LONG_READS"

inspector.py -c "$IN_ASSEMBLY" -r "$IN_READS" --datatype nanopore $ARGS -t "$THREADS" -o out
test -s out/summary_statistics
for f in summary_statistics structural_error.bed; do cp "out/$f" "${PREFIX}.inspector.$f"; done
for f in small_scale_error.bed Inspector.log; do [[ ! -e out/$f ]] || cp "out/$f" "${PREFIX}.inspector.$f"; done
```
<!-- generated: end -->

## Inputs and outputs
- **Input:** the assembly (FASTA) and long reads (FASTQ, Nanopore here).
- **Output:** `summary_statistics` (contigs, mapping rate, depth, error counts, QV), `structural_error.bed` and `small_scale_error.bed` with the position of each error, and a log.

## How to read the output
- **Structural error:** a region where the reads disagree with the assembly in a way that fits an expansion, collapse, inversion or haplotype switch. The BED line gives the position, the type, the size and the number of supporting reads.
- **Small-scale errors:** base changes and small insertions or deletions. With noisy reads many of these are read errors, not assembly errors.
- **Mapping rate:** the share of reads that map; a low value with a correct assembly points to poor reads.

## Common pitfalls
- **Noisy reads make the QV low.** The QV is computed from the reads, so a perfect genome scores about 32 with the old Nanopore reads of the tutorial, against 55 with yak.
- **Not every error is found.** In the tutorial the 5,000-base deletion is missed; [CRAQ](/tools/craq/) sees it.
- **Low depth** (below about 10-fold) loses errors.
