#!/usr/bin/env bash
# Run only in the dedicated preview checkout. Never start a PM2 daemon or app.
# Operator setup, through the guarded systemd-owned PM2 daemon only:
# pm2 start /bin/bash --name md3.io-next-update -- -c 'while :; do /bin/bash /home/floor/md3.io-next/scripts/preview-next.sh; sleep 600; done'
# The preview app uses HOST=127.0.0.1 PORT=4301 MD3_PREVIEW=next. Copy its script
# and interpreter from the existing production definition, never guess them.
set -euo pipefail

# Bash parses this entire block before executing it: reset may replace this file.
{
# Keep this lock outside the checkout so reset cannot replace its inode.
# Dry runs only read state and must not create even a lock file.
if [[ "${DRY_RUN:-}" != 1 ]]; then
  exec 9>/home/floor/.md3io-next-preview.lock
  flock -n 9 || { echo 'skip: another preview update is running'; exit 0; }
fi
fail() { echo "Preview failed: $*" >&2; exit 1; }
script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
dir="${PREVIEW_DIR:-/home/floor/md3.io-next}"
if [[ ! "$dir" =~ ^/[A-Za-z0-9._/-]+$ ]] || [[ "$dir" =~ (^|/)\.\.(/|$) ]]; then
  fail 'PREVIEW_DIR must be an absolute path of [A-Za-z0-9._/-] with no .. segment.'
fi
# Resolve aliases before reset: even a valid-looking path may point at production.
cd "$dir" || fail "preview checkout is missing: $dir"
dir=$(pwd -P)
[[ "${dir##*/}" = md3.io-next ]] || fail 'the dedicated directory must be named md3.io-next.'
[[ "$dir" != /home/floor/md3.io && "$dir" != /home/floor/md3.io/* && ! -L .git && -d .git ]] || fail 'a dedicated, non-worktree preview clone is required.'
[[ "$(git rev-parse --show-toplevel)" = "$dir" ]] || fail 'directory is not the preview repository root.'
[[ "$(git remote get-url origin)" =~ ^(https://github.com/floor/md3.io(\.git)?|git@github.com:floor/md3.io(\.git)?)$ ]] || fail 'origin is not floor/md3.io.'
[[ ! -L .preview-version ]] || fail '.preview-version must not be a symlink.'
trap 'result=$?; if [[ $result != 0 ]]; then echo "Preview update failed (exit $result); production was not changed. Check the preview checkout and app before retrying." >&2; fi' EXIT
# Use the managed runtime even in systemd's minimal environment, without changing PATH.
runtime=/home/admin/.bun/bin/bun
npm_cli=/home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/npm/bin/npm-cli.js
if [[ "${DRY_RUN:-}" = 1 ]]; then
  runtime=bun
  next=$(npm view material@next version) || fail 'cannot read material@next.'
  latest=$(npm view material@latest version) || fail 'cannot read material@latest.'
else
  [[ -x "$runtime" && -f "$npm_cli" ]] || fail 'managed Bun runtime or npm CLI is missing.'
  next=$("$runtime" --bun "$npm_cli" view material@next version) || fail 'cannot read material@next.'
  latest=$("$runtime" --bun "$npm_cli" view material@latest version) || fail 'cannot read material@latest.'
fi
recorded=
[[ ! -f .preview-version ]] || recorded=$(cat .preview-version)
decision=$("$runtime" "$script_dir/../src/server/preview-version.ts" "$next" "$latest" "$recorded") || fail 'version decision failed.'
echo "$decision"
[[ "$decision" = build:* ]] || exit 0
if [[ "${DRY_RUN:-}" = 1 ]]; then
  integrity=$(npm view "material@$next" dist.integrity) || fail 'cannot read material integrity.'
else
  integrity=$("$runtime" --bun "$npm_cli" view "material@$next" dist.integrity) || fail 'cannot read material integrity.'
fi
expected_integrity=$("$runtime" "$script_dir/../src/server/preview-provenance.ts" verify "$next" "$integrity") || fail 'package provenance rejected; checkout unchanged.'
if [[ "${DRY_RUN:-}" = 1 ]]; then
  printf '%s\n' "cd '$dir'" 'guard pm2-admin and require running md3.io-next' 'git fetch origin main' 'git reset --hard origin/main' "bun add --ignore-scripts --exact material@$next" 'verify bun.lock integrity against provenance' 'bun run build' 'guard pm2-admin and require running md3.io-next' 'pm2 reload md3.io-next' "require HTTP 200 and Preview: material $next from http://127.0.0.1:4301/" "write $next to .preview-version only after HTTP 200"
  exit 0
fi
bun='/home/admin/.bun/bin/bun'
pm2_cli='/home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/pm2/bin/pm2'
export PM2_HOME='/home/admin/.pm2'
expected_daemon_pid=
fail() { echo "Refusing preview: $*" >&2; exit 1; }

guard_daemon() {
  local unit property value state= main_pid= pid_file
  unit=$(systemctl show pm2-admin --property=ActiveState --property=MainPID) || fail 'cannot read pm2-admin.'
  while IFS='=' read -r property value; do
    case "$property" in
      ActiveState) state=$value ;;
      MainPID) main_pid=$value ;;
    esac
  done <<<"$unit"
  [[ "$state" = active ]] || fail 'pm2-admin is not active; check the unit, do not start PM2 by hand.'
  [[ "$main_pid" =~ ^[1-9][0-9]*$ ]] || fail 'pm2-admin has no MainPID.'
  pid_file=$(cat "$PM2_HOME/pm2.pid") || fail 'cannot read the PM2 daemon pid.'
  [[ "$pid_file" = "$main_pid" ]] || fail 'pm2.pid does not match pm2-admin MainPID (possible stale socket).'
  kill -0 "$main_pid" 2>/dev/null || fail 'pm2-admin MainPID is not alive.'
  [[ -S "$PM2_HOME/rpc.sock" ]] || fail 'PM2 RPC socket is missing.'
  [[ -z "$expected_daemon_pid" || "$main_pid" = "$expected_daemon_pid" ]] || fail 'pm2-admin daemon changed during deploy.'
  daemon_pid=$main_pid
}
pm2() {
  # Even a read-only CLI command can spawn a daemon; guard every invocation.
  guard_daemon
  "$bun" --bun "$pm2_cli" "$@"
}
require_running_app() {
  local app_pids app_pid
  app_pids=$(pm2 pid md3.io-next) || fail 'cannot query md3.io-next in the systemd-owned PM2 daemon.'
  [[ -n "$app_pids" ]] || fail 'md3.io-next is not a known running PM2 process; report it, do not start it.'
  while IFS= read -r app_pid; do
    [[ "$app_pid" =~ ^[1-9][0-9]*$ ]] || fail 'md3.io-next is not a known running PM2 process; report it, do not start it.'
  done <<<"$app_pids"
}

[[ -x "$bun" ]] || fail "Bun runtime is not executable: $bun"
[[ -f "$pm2_cli" && -x "$pm2_cli" ]] || fail "PM2 executable is missing: $pm2_cli"
guard_daemon
expected_daemon_pid=$daemon_pid
require_running_app


git fetch origin main
git reset --hard origin/main
# Never let a linked dependency turn the install into a write outside this clone.
[[ ! -L node_modules && ! -L node_modules/material ]] || fail 'linked dependency directory; refusing install.'
"$bun" add --ignore-scripts --exact "material@$next"
"$bun" "$script_dir/../src/server/preview-provenance.ts" lock "$next" "$expected_integrity" bun.lock
"$bun" run build
require_running_app
pm2 reload md3.io-next
guard_daemon
code=
for ((attempt=0; attempt<30; attempt++)); do
  health=$(curl --max-time 5 -s -w $'\n%{http_code}' http://127.0.0.1:4301/ || true)
  code=${health##*$'\n'}
  body=${health%$'\n'*}
  if [[ "$code" = 200 ]] && grep -Fq "Preview: material $next</strong>" <<<"$body"; then
    version_file=$(mktemp "$dir/.preview-version.XXXXXX")
    printf '%s\n' "$next" > "$version_file"
    mv -f "$version_file" .preview-version
    echo "Preview material@$next answers 200; version recorded."
    exit 0
  fi
  sleep 1
done
fail "preview did not answer 200 with material@$next (last status: $code); version was not recorded."
}
