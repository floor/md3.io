#!/usr/bin/env bash
# Owner-run setup, from the reviewed merge commit. The PR's run notes give this line with <merge-sha> and <sha256> filled in.
# Root downloads it to its own temporary file, checks the hash, runs that file, and keeps the script's exit status:
# sudo bash -c 'set -euo pipefail; f=$(mktemp); trap "rm -f -- $f" EXIT; curl -fsSL -o "$f" https://raw.githubusercontent.com/floor/md3.io/<merge-sha>/ops/next-preview-root.sh; echo "<sha256>  $f" | sha256sum -c -; bash "$f"'
# Nothing runs unless the whole file arrived: the body is one function, called on the last line.
# Undo uses the same commit's ops/next-preview-root-undo.sh, fetched the same way.
# The proxied next CNAME already exists. Production's site and certificate stay intact.
set -euo pipefail
main() {
umask 022
site=/etc/nginx/sites-available/next.md3.io.conf
link=/etc/nginx/sites-enabled/next.md3.io.conf
step() { printf '\n== %s\n' "$*"; }
stop() { echo "Stopped: $*" >&2; exit 1; }
absent() { [[ ! -e $1 && ! -L $1 ]]; }
production() {
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 https://md3.io/ --resolve md3.io:443:127.0.0.1) || stop 'production origin request failed.'
  [[ $code = 200 ]] || stop "production origin is $code, expected 200."
  echo 'Production origin: 200.'
}
preview_http() {
  local headers code
  headers=$(curl -sSI --max-time 10 http://next.md3.io/ --resolve next.md3.io:80:127.0.0.1) || stop 'preview HTTP origin request failed.'
  code=${headers%%$'\n'*}
  [[ "$code" =~ ^HTTP/[^[:space:]]+[[:space:]]301([[:space:]]|$) ]] || stop 'preview HTTP did not redirect with 301.'
  printf '%s\n' "$headers" | grep -iqE '^location:[[:space:]]*https://next\.md3\.io/[[:space:]]*$' || stop 'preview HTTP redirects somewhere unexpected.'
}
preview_https() {
  local reply headers body code
  reply=$(curl -sS -i --max-time 10 https://next.md3.io/ --resolve next.md3.io:443:127.0.0.1) || stop 'preview HTTPS origin request failed.'
  code=${reply%%$'\n'*}
  [[ "$code" =~ ^HTTP/[^[:space:]]+[[:space:]]200([[:space:]]|$) ]] || stop 'preview HTTPS is not 200.'
  headers=${reply%%$'\r\n\r\n'*}
  body=${reply#*$'\r\n\r\n'}
  printf '%s\n' "$headers" | grep -iqE '^x-robots-tag:[[:space:]]*noindex[[:space:]]*$' || stop 'preview noindex header is missing.'
  grep -Fq '<meta name="md3-preview" content="material ' <<<"$body" || stop 'preview identity marker is missing.'
  echo 'Preview origin: 200, noindex, version banner present.'
}
rollback() {
  echo 'Setup failed; disabling only the new preview site.' >&2
  if [[ -L $link && $(readlink "$link") = "$site" ]]; then rm -- "$link"; fi
  if nginx -t; then systemctl reload nginx || echo 'Rollback reload failed; inspect nginx.' >&2; fi
  echo 'The site file and any certificate made by certbot are kept for inspection.' >&2
}
[[ $EUID -eq 0 ]] || stop 'run it with sudo.'
step '1/6 Checks'
for path in "$site" "$link" /etc/letsencrypt/live/next.md3.io /etc/letsencrypt/renewal/next.md3.io.conf; do
  absent "$path" || stop "$path exists already."
done
if grep -Rqsw -- next.md3.io /etc/nginx/sites-enabled/ /etc/nginx/conf.d/; then
  stop 'an enabled configuration already names next.md3.io.'
else
  [[ $? = 1 ]] || stop 'cannot inspect nginx configurations.'
fi
nginx -t
production
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 http://127.0.0.1:4301/) || stop 'preview app request failed.'
[[ $code = 200 ]] || stop "preview app is $code, expected 200."
account=$(sed -n 's/^account = //p' /etc/letsencrypt/renewal/md3.io.conf)
[[ -n $account && $account =~ ^[A-Za-z0-9_-]+$ ]] || stop 'production certificate account is missing or invalid.'
step "2/6 Write $site"
cat > "$site" <<'NGINX'
# nginx vhost — next.md3.io: md3.io built on material's next release, behind Cloudflare.
# Bun (pm2 "md3.io-next", port 4301) serves it; nginx only proxies. TLS: certbot --nginx --cert-name next.md3.io --redirect -d next.md3.io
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

    location ^~ /.well-known/acme-challenge/ { allow all; }
    location ~ /\. { deny all; return 404; }

    access_log /var/log/nginx/next.md3.io-access.log;
    error_log  /var/log/nginx/next.md3.io-error.log;
}
NGINX
step '3/6 Enable it'
ln -s "$site" "$link"
done=0
trap 'status=$?; if [[ $done != 1 ]]; then rollback; fi; exit "$status"' EXIT
step '4/6 nginx check and reload'
nginx -t
systemctl reload nginx
production
# The TLS certificate does not exist until the next step; check HTTP here.
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 http://next.md3.io/ --resolve next.md3.io:80:127.0.0.1) || stop 'preview HTTP request failed.'
[[ $code = 200 ]] || stop 'preview HTTP origin is not 200 before certificate setup.'
step '5/6 Preview certificate'
certbot --nginx --non-interactive --agree-tos --account "$account" --cert-name next.md3.io --redirect -d next.md3.io
step '6/6 Check both origins'
production
nginx -t
preview_http
preview_https
production
done=1
public_next=$(curl -A floor-check/preview-setup -s -o /dev/null -w '%{http_code}' --max-time 10 https://next.md3.io/ || true)
public_production=$(curl -A floor-check/preview-setup -s -o /dev/null -w '%{http_code}' --max-time 10 https://md3.io/ || true)
echo "Public https://next.md3.io/: $public_next. Public https://md3.io/: $public_production."
if [[ $public_next = 200 && $public_production = 200 ]]; then
  echo 'Done: https://next.md3.io/ is the preview.'
else
  echo 'The origin is set up and kept, but the public check is not 200 for both: check Cloudflare before announcing the preview.' >&2
  exit 2
fi
}
main "$@"
