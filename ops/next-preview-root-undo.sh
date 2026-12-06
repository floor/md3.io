#!/usr/bin/env bash
# Takes next.md3.io off: removes its sites-enabled link and reloads nginx. The site file and the certificate stay,
# so the root script cannot run again until they are removed by hand; the lines below say how.
#   sudo bash /home/floor/md3.io-next/ops/next-preview-root-undo.sh
set -euo pipefail
link=/etc/nginx/sites-enabled/next.md3.io.conf
[[ $EUID -eq 0 ]] || { echo 'Run it with sudo.' >&2; exit 1; }
if [[ -L $link ]]; then rm "$link"; echo "Removed $link."; else echo "$link was not there."; fi
nginx -t
systemctl reload nginx
echo 'next.md3.io is off. Kept: /etc/nginx/sites-available/next.md3.io.conf and its certificate.'
echo 'To remove those too: certbot delete --cert-name next.md3.io, then delete the site file.'
