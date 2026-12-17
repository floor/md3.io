#!/usr/bin/env bash
# Owner-run undo, from the reviewed merge commit. The PR's run notes give this line with <merge-sha> and <sha256> filled in.
# Root downloads it to its own temporary file, checks the hash, runs that file, and keeps the script's exit status:
# sudo bash -c 'set -euo pipefail; f=$(mktemp); trap "rm -f -- $f" EXIT; curl -fsSL -o "$f" https://raw.githubusercontent.com/floor/md3.io/<merge-sha>/ops/webhook-nginx-root-undo.sh; echo "<sha256>  $f" | sha256sum -c -; bash "$f"'
# Nothing runs unless the whole file arrived: the body is one function, called on the last line.
set -euo pipefail
main() {
site=/etc/nginx/sites-available/md3.io.conf
snippet=/etc/nginx/snippets/md3io-github-webhook.conf
stop() { echo "Stopped: $*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || stop 'run it with sudo.'
[[ -f "$site" && ! -L "$site" ]] || stop "missing $site."

if ! grep -Fq "$snippet" "$site" && [[ ! -e "$snippet" && ! -L "$snippet" ]]; then
  echo 'No webhook nginx configuration present; nothing to undo.'
  exit 0
fi

backup=$(mktemp /tmp/md3io-nginx-undo.XXXXXX)
cp -- "$site" "$backup"
trap 'rm -f -- "$backup"' EXIT

grep -Fv "$snippet" "$backup" > "$site" || true
rm -f -- "$snippet"

if ! nginx -t || ! systemctl reload nginx; then
  cp -- "$backup" "$site"
  stop 'nginx check or reload failed; restored previous md3.io.conf.'
fi

code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 https://md3.io/ --resolve md3.io:443:127.0.0.1) || stop 'production origin request failed.'
[[ $code = 200 ]] || stop "production origin is $code, expected 200."
echo 'Production origin: 200. /hooks/github proxy removed.'
}
main "$@"
