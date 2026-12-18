#!/usr/bin/env bash
# Deploy md3.io production (main branch, stable npm material) directly on the host.
# Called by the signed GitHub webhook listener and the hourly safety check.
# Usage: deploy-stable.sh [<full-40-hex-sha>]
# When no SHA is given, resolves origin/main. No-op when the live checkout is already at that SHA.
set -euo pipefail

script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
site_dir="${DEPLOY_DIR:-/home/floor}"
origin="https://github.com/floor/md3.io.git"
live="$site_dir/md3.io"

if [[ ! "$site_dir" =~ ^/[A-Za-z0-9._/-]+$ ]] || [[ "$site_dir" =~ (^|/)\.\.(/|$) ]]; then
  echo "Refusing deploy: DEPLOY_DIR must be an absolute path of [A-Za-z0-9._/-] with no .. segment." >&2
  exit 1
fi

# Per-site lock shared by the webhook listener and the hourly safety check (fd 8 avoids deploy-release.sh's fd 9).
stable_lock="$site_dir/.md3io-stable-deploy.lock"
if [[ -L "$stable_lock" ]]; then
  echo "Refusing deploy: stable deploy lock must not be a symlink." >&2
  exit 1
fi
exec 8<>"$stable_lock"
flock -x 8

sha="${1:-}"
if [[ -z "$sha" ]]; then
  line=$(git ls-remote --exit-code "$origin" refs/heads/main) || { echo "Cannot read origin/main." >&2; exit 1; }
  sha=${line%%$'\t'*}
fi

if [[ ! "$sha" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Refusing deploy: a full 40-hex commit SHA is required." >&2
  exit 1
fi

if [[ -d "$live" ]]; then
  current=$(git -C "$live" rev-parse --verify HEAD 2>/dev/null || true)
  if [[ "$current" = "$sha" ]]; then
    echo "current: md3.io main $sha"
    exit 0
  fi
fi

DEPLOY_LOCAL=1 DEPLOY_SITE=stable DEPLOY_DIR="$site_dir" bash "$script_dir/deploy.sh" prebuild "$sha"
DEPLOY_LOCAL=1 DEPLOY_SITE=stable DEPLOY_DIR="$site_dir" bash "$script_dir/deploy.sh" switch "$sha"
