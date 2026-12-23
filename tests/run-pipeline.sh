#!/usr/bin/env bash
# Run a tutorial pipeline for real (-profile test,mamba) with the pinned builder.
# Usage: tests/run-pipeline.sh <run directory> <name in pipelines/>   (NXF: Nextflow launcher; BUILDER_DIR: local builder)
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
run=${1:?usage: run-pipeline.sh <run directory> <name>}
name=${2:?pipeline name}
mkdir -p "$run/conda"
run=$(cd "$run" && pwd)
out=$run/$name-$(date +%Y%m%d-%H%M%S)
export NXF_CONDA_CACHEDIR=$run/conda MAMBA_ALWAYS_YES=true
node "${BUILDER_DIR:-$repo/.cache/builder}/src/cli-spec.ts" nextflow "$repo/pipelines/$name.json" "$out" > /dev/null
cd "$out"
"${NXF:-nextflow}" run main.nf -profile test,mamba -ansi-log false -with-trace trace.txt > run.log 2>&1 || { echo "FAIL $out/run.log"; exit 1; }
echo "PASS $name: $out"
