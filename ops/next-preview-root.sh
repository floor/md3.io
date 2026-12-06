#!/usr/bin/env bash
# The root part of the next.md3.io preview: one nginx site and its own certificate. Run once, by the owner, on the
# server, after the preview app answers on 127.0.0.1:4301 and the DNS record for next.md3.io (DNS only) is in:
#   sudo bash /home/floor/md3.io-next/ops/next-preview-root.sh
# Undo: sudo bash /home/floor/md3.io-next/ops/next-preview-root-undo.sh
# md3.io's own site file and certificate are never touched.
set -euo pipefail
umask 022
site=/etc/nginx/sites-available/next.md3.io.conf
link=/etc/nginx/sites-enabled/next.md3.io.conf
step() { printf '\n== %s\n' "$*"; }
stop() { echo "Stopped: $*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || stop 'run it with sudo.'

step '1/6 Checks'
[[ ! -e $site && ! -e $link ]] || stop "$site or $link exists already."
curl -fsS -o /dev/null --max-time 5 http://127.0.0.1:4301/ || stop 'the preview app does not answer on 127.0.0.1:4301.'
echo 'No next.md3.io site yet; the preview app answers.'

step "2/6 Write $site"
cat > "$site" <<'NGINX'
# nginx vhost — next.md3.io: md3.io built on material's next release, behind Cloudflare.
# Bun (pm2 "md3.io-next", port 4301) serves it; nginx only proxies. TLS: certbot --nginx -d next.md3.io
server {
    listen 80;
    listen [::]:80;
    server_name next.md3.io;

    add_header X-Frame-Options         "SAMEORIGIN"                      always;
    add_header X-Content-Type-Options  "nosniff"                         always;
    add_header Referrer-Policy         "strict-origin-when-cross-origin" always;

    include /etc/nginx/cloudflare/real-ip.conf;

    location / {
        proxy_pass http://127.0.0.1:4301;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Accept-Encoding   $http_accept_encoding;
        proxy_buffering on;
        proxy_buffer_size 16k;
        proxy_buffers 8 16k;
    }

    location ~ /\.well-known { allow all; }
    location ~ /\. { deny all; return 404; }

    access_log /var/log/nginx/next.md3.io-access.log;
    error_log  /var/log/nginx/next.md3.io-error.log;
}
NGINX

step '3/6 Enable it'
ln -s "$site" "$link"

step '4/6 nginx -t, then reload'
if ! nginx -t; then rm -f "$link"; stop 'nginx -t failed; the site was disabled again, nothing reloaded.'; fi
systemctl reload nginx

step '5/6 Certificate for next.md3.io (certbot --nginx)'
certbot --nginx -d next.md3.io

step '6/6 nginx -t and a request'
nginx -t
curl -sI --max-time 10 http://next.md3.io/ | head -5
curl -sI --max-time 10 https://next.md3.io/ | grep -i -E '^(HTTP|x-robots-tag)'
echo
echo 'Done. Next: switch the next.md3.io DNS record to Proxied.'
