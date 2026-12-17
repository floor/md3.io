#!/usr/bin/env bash
# Owner-run setup, from the reviewed merge commit. The PR's run notes give this line with <merge-sha> and <sha256> filled in.
# Root downloads it to its own temporary file, checks the hash, runs that file, and keeps the script's exit status:
# sudo bash -c 'set -euo pipefail; f=$(mktemp); trap "rm -f -- $f" EXIT; curl -fsSL -o "$f" https://raw.githubusercontent.com/floor/md3.io/<merge-sha>/ops/webhook-nginx-root.sh; echo "<sha256>  $f" | sha256sum -c -; bash "$f"'
# Nothing runs unless the whole file arrived: the body is one function, called on the last line.
# Undo uses the same commit's ops/webhook-nginx-root-undo.sh, fetched the same way.
set -euo pipefail
main() {
umask 022
site=/etc/nginx/sites-available/md3.io.conf
snippet=/etc/nginx/snippets/md3io-github-webhook.conf
include_line='    include /etc/nginx/snippets/md3io-github-webhook.conf;'
backup=
step() { printf '\n== %s\n' "$*"; }
stop() { echo "Stopped: $*" >&2; exit 1; }
production() {
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 https://md3.io/ --resolve md3.io:443:127.0.0.1) || stop 'production origin request failed.'
  [[ $code = 200 ]] || stop "production origin is $code, expected 200."
  echo 'Production origin: 200.'
}
rollback() {
  echo 'Setup failed; restoring md3.io nginx configuration.' >&2
  if [[ -n "$backup" && -f "$backup" ]]; then cp -- "$backup" "$site"; fi
  rm -f -- "$snippet"
  if nginx -t; then systemctl reload nginx || echo 'Rollback reload failed; inspect nginx.' >&2; fi
}
[[ $EUID -eq 0 ]] || stop 'run it with sudo.'
step '1/5 Checks'
[[ -f "$site" && ! -L "$site" ]] || stop "missing $site."
[[ ! -e "$snippet" && ! -L "$snippet" ]] || stop "$snippet exists already."
if grep -Fq "$snippet" "$site"; then stop "$site already includes $snippet."; fi
nginx -t
production
local_code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 -X POST -H 'Content-Type: application/json' -d '{}' http://127.0.0.1:4390/hooks/github) || stop 'webhook listener is not reachable on 127.0.0.1:4390 (start ecosystem.webhook.config.cjs through pm2-admin first).'
[[ $local_code = 401 ]] || stop "webhook listener returned $local_code on unsigned POST, expected 401."
echo 'Loopback webhook listener: 401 on unsigned POST.'

step "2/5 Write $snippet"
mkdir -p /etc/nginx/snippets
backup=$(mktemp /tmp/md3io-nginx-backup.XXXXXX)
cp -- "$site" "$backup"
done=0
trap 'status=$?; if [[ $done != 1 ]]; then rollback; fi; rm -f -- "$backup"; exit "$status"' EXIT
cat > "$snippet" <<'NGINX'
# Signed GitHub webhook listener (pm2 "md3.io-webhook", loopback port 4390).
location = /hooks/github {
    limit_except POST { deny all; }
    client_max_body_size 1m;
    proxy_pass http://127.0.0.1:4390/hooks/github;
    proxy_http_version 1.1;
    proxy_set_header Host              $host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_pass_request_headers         on;
    proxy_buffering                    off;
    proxy_read_timeout                 15s;
}
NGINX

step "3/5 Include $snippet in $site"
awk -v inc="$include_line" '
  !inserted && /^[[:space:]]*location[[:space:]]+\/[[:space:]]*\{/ {
    print inc
    print ""
    inserted = 1
  }
  { print }
  END { if (!inserted) exit 1 }
' "$backup" > "$site" || stop "could not find location / block in $site."

step '4/5 nginx check and reload'
nginx -t
systemctl reload nginx

step '5/5 Verify origin and /hooks/github'
production
hook_code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -X POST -H 'Content-Type: application/json' -d '{}' https://md3.io/hooks/github --resolve md3.io:443:127.0.0.1) || stop 'origin webhook request failed.'
[[ $hook_code = 401 ]] || stop "https://md3.io/hooks/github returned $hook_code on unsigned POST, expected 401."
echo 'Origin https://md3.io/hooks/github: 401 on unsigned POST.'
done=1
echo 'Done: https://md3.io/hooks/github proxies to 127.0.0.1:4390.'
}
main "$@"
