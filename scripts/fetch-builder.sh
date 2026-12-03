#!/usr/bin/env bash
# Fetch the Pipeline Builder at the commit pinned in builder.json (and its pinned module files) into .cache/builder.
set -euo pipefail
cd "$(dirname "$0")/.."
read -r url commit < <(node -p "const b=require('./builder.json'); b.url+' '+b.commit")
dir=.cache/builder
[ -d "$dir/.git" ] || { git init -q "$dir"; git -C "$dir" remote add origin "$url"; }
git -C "$dir" cat-file -e "$commit^{commit}" 2>/dev/null || git -C "$dir" fetch -q --depth 1 origin "$commit"
git -C "$dir" checkout -q "$commit"
bash "$dir/scripts/fetch-modules.sh"
