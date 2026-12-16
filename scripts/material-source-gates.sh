#!/usr/bin/env bash
# Run in a disposable gate checkout after the frozen site install.
set -euo pipefail
[[ $# = 2 || $# = 4 ]] || { echo 'Usage: material-source-gates.sh <material-sha> <material-clone> [<addons-sha> <addons-clone>]' >&2; exit 2; }
sha=$1
clone=$2
root=$(pwd -P)
git diff --exit-code HEAD -- package.json bun.lock
trap 'git restore --source=HEAD --worktree -- package.json bun.lock' EXIT
inputs=$(bun scripts/material-from-source.ts build "$sha" "$root/.material-source-cache" "$clone")
IFS=$'\t' read -r tarball integrity <<< "$inputs"
version=$(bun scripts/material-from-source.ts install "$sha" "$tarball" "$integrity" "$root")
if [[ $# = 4 ]]; then
  addons_inputs=$(bun scripts/material-from-source.ts addons-build "$3" "$root/.addons-source-cache" "$root" "$4")
  IFS=$'\t' read -r addons_tarball addons_integrity <<< "$addons_inputs"
  addons_version=$(bun scripts/material-from-source.ts addons-install "$3" "$addons_tarball" "$addons_integrity" "$root")
  printf 'Source gate material-addons %s; %s; %s\n' "$addons_version" "$3" "$addons_integrity"
fi
# The gate exercises installed source, with the reviewed registry pin and lock
# still present for checks that inspect the repository's release configuration.
printf 'Source gate material %s; %s; %s\n' "$version" "$sha" "$integrity"
