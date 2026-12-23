---
title: yak
description: Measure the base accuracy of an assembly from short-read k-mers.
---

Estimates how many base errors a genome assembly has, by checking its k-mers against k-mers counted in independent short reads. The result is a quality value (QV).

[Tutorial: how many base errors does an assembly have?](/tools/yak/tutorial/)

## When to use it
- To judge the base-level accuracy of a draft or polished assembly when you have short reads of the same individual that were not used to build or polish it.
- To compare assemblies of the same genome: the better one has the higher QV.

## When not to use it
- If the short reads were used to polish the assembly: the score is then too high.
- For structural errors (inversions, deletions, misjoins): `yak` sees base errors, not rearrangements. Use a long-read tool such as [Inspector](/tools/inspector/) or [CRAQ](/tools/craq/).
- With low read depth: missing k-mers count as errors (see the tutorial).

## Reference
<!-- generated: start -->
| | |
|---|---|
| Version | 0.1 |
| Tool licence | MIT |
| Documentation | https://github.com/lh3/yak/blob/master/README.md |
| Publication | no journal article; see the documentation |
| Pipeline step | [yak_qv](https://github.com/biodatum/biodatum-pipeline-builder/tree/3b34a9b3b3458c0c94ae3d3ddec2417f61d6412f/spec/tools/yak_qv) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
| Min. sequence length | `-l` | 0 | Shorter sequences are skipped. 0 = all. |
| QV per sequence | `-p` | off | Also report each sequence. |

### Script the pipeline runs (default settings)
The same script for Nextflow and Snakemake; the variables above it are set by the pipeline.
```bash
# yak_qv: yak 0.1
PREFIX="${SAMPLE}"
THREADS=2
MEMORY_MB=12000
ARGS='-l 100000'
IN_ASSEMBLY="$ASSEMBLY"
IN_YAK="$OUT/yak_count/${SAMPLE}.yak"

yak qv $ARGS -t "$THREADS" "$IN_YAK" "$IN_ASSEMBLY" > "${PREFIX}.qv.txt" 2> "${PREFIX}.qv.log" || { cat "${PREFIX}.qv.log" >&2; exit 1; }
grep -q '^QV' "${PREFIX}.qv.txt"
```
<!-- generated: end -->

## Inputs and outputs
- **Input:** a k-mer table made from short reads (`yak count`) and the assembly as FASTA.
- **Output:** a text file whose `QV` line gives the quality without and with a correction for errors in the reads, and a log. **QV 30 = 1 error in 1,000 bases, QV 40 = 1 in 10,000.**

## How to read the output
- **QV:** the first number is the raw score, the second corrects for k-mers that are missing because of errors in the reads. If the correction fails, `yak` prints `-1.000`.
- Compare QV values only between runs with the same reads and the same k-mer size.

## Common pitfalls
- **Too few reads.** At about 3-fold coverage the QV of a perfect genome falls below 20.
- **Reads from another individual.** Real differences between the individual and the reference count as errors: a human reference scored against a different person's reads has a QV around 28.
- **The Bloom filter size.** The default (`-b 37`) needs about 16 GB; use `-b 32` for a bacterial genome.
- **A high QV does not mean a correct assembly.** Large misjoins add few wrong k-mers.
