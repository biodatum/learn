# Biodatum Learn

Tutorials on genomics tools: https://learn.biodatum.io (in development).

## Use
```
npm ci
npm run fetch        # the Pipeline Builder at the commit in builder.json, with its module files
npm run reference    # rewrite the generated parts of the tool pages
npm run dev          # http://localhost:4321
npm run build        # static site in dist/
```
Node >= 22.18. Astro 6 / Starlight 0.38 are pinned (newer Astro needs a newer Node).

## Layout
| Path | Content |
|---|---|
| `src/content/docs/tools/<tool>/index.md` | tool page: When to use it, When not to use it, Reference (generated), Inputs and outputs, How to read the output, Common pitfalls |
| `src/content/docs/tools/<tool>/tutorial.md` | by hand first, then the same step in Nextflow, then change one setting |
| `pipelines/<tool>.json` | the tutorial's pipeline |
| `builder.json` | pinned commit of the Pipeline Builder |
| `scripts/tool-facts.json` | licence, documentation and publication of each tool |

## Checks
- `node tests/tutorial.ts src/content/docs/tools/fastp/tutorial.md <empty dir>` (the tutorial's tools on PATH): runs the ```` ```bash run ```` blocks and compares the ```` ```text expect ```` blocks.
- `NXF=nextflow tests/run-pipeline.sh <run dir> fastp`: runs the tutorial pipeline for real.
- 2026-12-03 (bwa-mem, haplotypecaller): outputs repeated in fresh folders; alignments and variant calls identical by hand and by pipeline, also with the changed setting. Tools came from the pipelines' environments (bcftools 1.22 from a local one); the `mamba create` lines were only dry-run.
- These two need the builder's public-data input, which the pin in `builder.json` includes since 2026-12-21 (builder 586987f); `BUILDER_DIR=<builder checkout>` still works for unpublished builder changes.
- Their data is read from Genome in a Bottle's public copy on Amazon S3; if the files move, the tutorials break.
- Not checked automatically: install commands, the comparison between the two parts and the clicks in the builder.
- 2026-12-03 (fastp): tutorial commands and outputs matched; reads trimmed by hand and by the pipeline were identical.

- 2026-12-21 (yak, inspector, craq): the by-hand blocks of the three tutorials ran against the real public data (E. coli K-12 MG1655; NCBI efetch, ENA) and all outputs matched (5, 5 and 4 comparisons). The pipelines (`pipelines/{yak,inspector,craq}.json`) were run as generated projects (`-profile mamba`, samplesheet with the reference and the damaged copy): yak and Inspector gave the same numbers as by hand; CRAQ gave the same AQI (93.7 / 100 and 91.7 / 65.0) and the same two structural errors. The data are downloaded from NCBI and ENA at run time; plan and results in `docs/assembly-qc-tutorials-plan.md`.

- 2026-12-21 (markduplicates, mosdepth, multiqc): by-hand blocks of the three tutorials ran against the real public data and all outputs matched (4 comparisons each; the MultiQC one after fixing a locale-dependent `ls`). Pipelines `pipelines/{markduplicates,mosdepth,multiqc}.json` ran as generated projects (`-profile test,mamba`): the duplicate metrics (20660 / 98 / 2 / 0.004877), the mosdepth summary (6004480 bases) and the MultiQC table (one HG002 row) are the same as by hand. The MultiQC run showed a builder defect (Picard and flagstat rows split because `.bam` and `.flagstat` were missing from the name-cleaning list); fixed in builder 302cb52. The change-one-setting steps of part 2 were not run through Nextflow.

- 2026-12-23: moved to the builder that writes Nextflow and Snakemake projects (3b34a9b). All nine tutorial pipelines ran with the step names a reader gets by clicking. fastp reads, BWA-MEM alignments and HaplotypeCaller calls have the same checksums as the commands run by hand; the other six give the numbers printed in their tutorials (their by-hand parts were not run again). The yak and Inspector tutorials had been published without their last steps, now written. The change-one-setting steps of part 2 were not run through Nextflow.

## Licence
Text: CC BY 4.0. Code: MIT. See `LICENSE`.

## Rules
Public data only.
