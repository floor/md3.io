#!/usr/bin/env bash
# Owner-run undo, from the reviewed merge commit. The PR's run notes give this line with <merge-sha> and <sha256> filled in.
# Root downloads it to its own temporary file, checks the hash, runs that file, and keeps the script's exit status:
# sudo bash -c 'set -euo pipefail; f=$(mktemp); trap "rm -f -- $f" EXIT; curl -fsSL -o "$f" https://raw.githubusercontent.com/floor/md3.io/<merge-sha>/ops/next-preview-root-undo.sh; echo "<sha256>  $f" | sha256sum -c -; bash "$f"'
# Nothing runs unless the whole file arrived: the body is one function, called on the last line.
# The preview site file and certificate are kept for inspection.
set -euo pipefail
main() {
site=/etc/nginx/sites-available/next.md3.io.conf
link=/etc/nginx/sites-enabled/next.md3.io.conf
stop() { echo "Stopped: $*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || stop 'run it with sudo.'
if [[ ! -e $link && ! -L $link ]]; then echo 'No preview link; nothing to undo.'; exit 0; fi
[[ -L $link && $(readlink "$link") = "$site" ]] || stop 'unexpected preview link; nothing removed.'
# If a preview is still running, require its stable identity before disabling it.
preview_code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:4301/ || true)
if [[ $preview_code = 200 ]]; then
  preview_body=$(curl -fsS --max-time 5 http://127.0.0.1:4301/) || stop 'cannot verify preview identity.'
  grep -Fq '<meta name="md3-preview" content="material ' <<<"$preview_body" || stop 'unexpected service on the preview port; nothing disabled.'
fi
rm -- "$link"
if ! nginx -t || ! systemctl reload nginx; then
  ln -s "$site" "$link"
  stop 'nginx check or reload failed; the preview link was restored.'
fi
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 https://md3.io/ --resolve md3.io:443:127.0.0.1) || stop 'production origin request failed.'
[[ $code = 200 ]] || stop "production origin is $code, expected 200."
echo 'Production origin: 200. Preview disabled; its site file and certificate are kept.'
if grep -Rl -- next.md3.io /etc/nginx/sites-enabled/ /etc/nginx/conf.d/; then
  echo 'An enabled site still references next.md3.io; keep its certificate.'
else
  [[ $? = 1 ]] || stop 'cannot inspect enabled configurations; keep the certificate.'
  echo 'No enabled site references next.md3.io. To remove the certificate: certbot delete --cert-name next.md3.io, then delete the site file.'
fi
echo 'If the preview goes for good, the owner deletes the DNS CNAME next in Cloudflare.'
}
main "$@"
