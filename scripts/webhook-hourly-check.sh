#!/usr/bin/env bash
# Hourly safety check replacing the 2-minute md3.io-next-update loop.
# Runs what a missed webhook would have run for both next.md3.io and md3.io;
# both underlying scripts are no-ops when the live site is already current.
set -uo pipefail

status=0

if [[ -x /home/floor/md3.io-next/scripts/preview-next.sh ]] || [[ -f /home/floor/md3.io-next/scripts/preview-next.sh ]]; then
  PREVIEW_HOURLY_RETRY=1 /bin/bash /home/floor/md3.io-next/scripts/preview-next.sh || status=1
fi

# The installed guard survives a rollback to scripts that do not know holds.
# A missing installation is an error, never a fallback to an unguarded deploy.
/bin/bash /home/floor/md3io-webhook/current/scripts/deploy-stable-guard.sh || status=1

exit "$status"
