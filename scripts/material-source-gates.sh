#!/usr/bin/env bash
# Run in a disposable gate checkout after the frozen site install.
set -euo pipefail
[[ $# = 2 ]] || { echo 'Usage: material-source-gates.sh <material-sha> <material-clone>' >&2; exit 2; }
sha=$1
clone=$2
root=$(pwd -P)
git diff --exit-code HEAD -- package.json bun.lock
trap 'git restore --source=HEAD --worktree -- package.json bun.lock' EXIT
inputs=$(bun scripts/material-from-source.ts build "$sha" "$root/.material-source-cache" "$clone")
IFS=$'\t' read -r tarball integrity <<< "$inputs"
version=$(bun scripts/material-from-source.ts install "$sha" "$tarball" "$integrity" "$root")
# The gate exercises installed source, with the reviewed registry pin and lock
# still present for checks that inspect the repository's release configuration.
printf 'Source gate material %s; %s; %s\n' "$version" "$sha" "$integrity"
