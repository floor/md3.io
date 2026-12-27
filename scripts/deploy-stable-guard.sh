#!/usr/bin/env bash
# Installed outside release folders. Every automatic stable deployment enters here,
# including when the live release predates deployment holds.
set -euo pipefail
script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
site_dir="${DEPLOY_DIR:-/home/floor}"
origin=https://github.com/floor/md3.io.git
[[ "$site_dir" =~ ^/[A-Za-z0-9._/-]+$ && ! "$site_dir" =~ (^|/)\.\.(/|$) ]] || { echo 'Invalid DEPLOY_DIR.' >&2; exit 1; }
fail() { echo "Refusing deploy: $*" >&2; exit 1; }
guard_lock="$site_dir/.md3io-stable-guard.lock"
[[ ! -L "$guard_lock" ]] || fail 'stable guard lock must not be a symlink.'
exec 7<>"$guard_lock"
flock -x 7
sha=${1:-}
[[ $# -le 1 ]] || fail 'expected at most one commit SHA.'
if [[ -z "$sha" ]]; then
  line=$(git ls-remote --exit-code "$origin" refs/heads/main) || fail 'cannot read origin/main.'
  sha=${line%%$'\t'*}
fi
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || fail 'a full 40-hex commit SHA is required.'
source "$script_dir/stable-deploy-hold.sh"
held=0
check_stable_hold "$sha" automatic || held=$?
if [[ "$held" = 10 ]]; then exit 0; fi
if [[ "$held" != 0 ]]; then exit 1; fi

# The old release takes its own locks; fd 7 remains held through both steps.
MD3_STABLE_GUARD_LOCKED=1 DEPLOY_DIR="$site_dir" bash "$site_dir/md3.io/scripts/deploy-stable.sh" "$sha"

# Only after a successful deploy (or current-release no-op). A stale installation
# must not undo the healthy switch, but remains visible on each hourly run.
live="$site_dir/md3.io"
stale=0
for file in scripts/deploy-stable-guard.sh scripts/stable-deploy-hold.sh scripts/webhook-hourly-check.sh scripts/webhook-listener.ts src/server/webhook-listener.ts ecosystem.webhook.config.cjs; do
  cmp -s -- "$script_dir/../$file" "$live/$file" || stale=1
done
if [[ "$stale" = 1 ]]; then
  echo "webhook install out of date, run DEPLOY_DIR=$site_dir bash $live/scripts/install-webhook.sh"
  exit 1
fi
