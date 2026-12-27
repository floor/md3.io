#!/usr/bin/env bash
# Explicit local installation/update only. Does not reload processes or deploy a site.
set -euo pipefail
source_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)
site_dir="${DEPLOY_DIR:-/home/floor}"
[[ "$site_dir" =~ ^/[A-Za-z0-9._/-]+$ && ! "$site_dir" =~ (^|/)\.\.(/|$) ]] || { echo 'Invalid DEPLOY_DIR.' >&2; exit 1; }
destination="$site_dir/md3io-webhook"
[[ ! -L "$destination" ]] || { echo 'Refusing a symlinked webhook installation directory.' >&2; exit 1; }
mkdir -p -- "$destination/versions"
[[ ! -L "$destination/versions" ]] || { echo 'Refusing a symlinked webhook versions directory.' >&2; exit 1; }
stage=$(mktemp -d "$destination/versions/install.XXXXXX")
# Keep previous installations for recovery; only the current pointer changes.
trap 'if [[ -n "${link_stage:-}" ]]; then rm -f -- "$link_stage/current"; rmdir -- "$link_stage"; fi' EXIT
for file in scripts/deploy-stable-guard.sh scripts/stable-deploy-hold.sh scripts/webhook-hourly-check.sh scripts/webhook-listener.ts src/server/webhook-listener.ts ecosystem.webhook.config.cjs; do
  [[ -f "$source_dir/$file" && ! -L "$source_dir/$file" ]] || { echo "Missing regular source file: $file" >&2; exit 1; }
  mkdir -p -- "$stage/$(dirname "$file")"
  cp -- "$source_dir/$file" "$stage/$file"
done
link_stage=$(mktemp -d "$destination/.link.XXXXXX")
ln -s -- "$stage" "$link_stage/current"
python3 - "$link_stage/current" "$destination/current" <<'PYTHON'
import os, sys
os.replace(sys.argv[1], sys.argv[2])
PYTHON
echo "Webhook installed at $destination/current. Apply its ecosystem.webhook.config.cjs through the verified PM2 service, then save the process configuration."
