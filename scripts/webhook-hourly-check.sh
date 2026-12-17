#!/usr/bin/env bash
# Hourly safety check replacing the 2-minute md3.io-next-update loop.
# Runs what a missed webhook would have run for both next.md3.io and md3.io;
# both underlying scripts are no-ops when the live site is already current.
set -uo pipefail

status=0

if [[ -x /home/floor/md3.io-next/scripts/preview-next.sh ]] || [[ -f /home/floor/md3.io-next/scripts/preview-next.sh ]]; then
  /bin/bash /home/floor/md3.io-next/scripts/preview-next.sh || status=1
fi

if [[ -x /home/floor/md3.io/scripts/deploy-stable.sh ]] || [[ -f /home/floor/md3.io/scripts/deploy-stable.sh ]]; then
  /bin/bash /home/floor/md3.io/scripts/deploy-stable.sh || status=1
fi

exit "$status"
