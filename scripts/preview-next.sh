#!/usr/bin/env bash
# Run only in the dedicated preview checkout. Never start a PM2 daemon or app.
# Operator setup, through the guarded systemd-owned PM2 daemon only, from the preview checkout:
#   pm2 start ecosystem.next.config.cjs && pm2 save
# That file starts the preview app (bun server.ts, as production, on 127.0.0.1:4301 with MD3_PREVIEW=next) and the
# updater, a loop that tracks md3.io's next branch every two minutes.
set -euo pipefail

# Bash parses this entire block before executing it: reset may replace this file.
{
fail() { echo "Preview failed: $*" >&2; exit 1; }
# Keep this lock outside the checkout so reset cannot replace its inode.
# Dry runs only read state and must not create even a lock file.
if [[ "${DRY_RUN:-}" != 1 ]]; then
  preview_lock=/home/floor/.md3io-next-preview.lock
  [[ ! -L "$preview_lock" ]] || fail 'preview update lock must not be a symlink.'
  exec 9<>"$preview_lock"
  flock -n 9 || { echo 'skip: another preview update is running'; exit 0; }
fi
script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
source "$script_dir/preview-rollback.sh"
phase=directory
trap 'result=$?; if [[ $result != 0 ]]; then preview_log_failure "${phase:-preflight}" "${built_sha:-${next_sha:-unknown}}" "${version:-unknown}" "$result" "no candidate promoted"; fi' EXIT
dir="${PREVIEW_DIR:-/home/floor/md3.io-next}"
if [[ ! "$dir" =~ ^/[A-Za-z0-9._/-]+$ ]] || [[ "$dir" =~ (^|/)\.\.(/|$) ]]; then
  fail 'PREVIEW_DIR must be an absolute path of [A-Za-z0-9._/-] with no .. segment.'
fi
# Once switched to a managed release, only deploy.sh should change what serves.
if [[ -L "$dir" ]]; then
  parent=$(cd "$(dirname "$dir")" && pwd -P) || fail 'cannot resolve preview release parent.'
  release_root="$parent/md3.io-next-releases"
  target=$(readlink "$dir") || fail 'cannot read the preview symlink.'
  rev=${target##*/}
  [[ "${dir##*/}" = md3.io-next && "$rev" =~ ^[0-9a-f]{40}$ && "$target" = "$release_root/$rev"
     && -d "$target" && ! -L "$target" && ! -L "$release_root"
     && -f "$release_root/.$rev.ready" && ! -L "$release_root/.$rev.ready" ]] || fail 'preview symlink is not a managed release.'
  echo 'skip: preview is managed by release switching'
  exit 0
fi
# Resolve aliases before reset: even a valid-looking path may point at production.
cd "$dir" || fail "preview checkout is missing: $dir"
dir=$(pwd -P)
[[ "${dir##*/}" = md3.io-next ]] || fail 'the dedicated directory must be named md3.io-next.'
[[ "$dir" != /home/floor/md3.io && "$dir" != /home/floor/md3.io/* && ! -L .git && -d .git ]] || fail 'a dedicated, non-worktree preview clone is required.'
[[ "$(git rev-parse --show-toplevel)" = "$dir" ]] || fail 'directory is not the preview repository root.'
[[ "$(git remote get-url origin)" =~ ^(https://github.com/floor/md3.io(\.git)?|git@github.com:floor/md3.io(\.git)?)$ ]] || fail 'origin is not floor/md3.io.'
[[ ! -L .preview-version ]] || fail '.preview-version must not be a symlink.'

# Use the managed runtime even in systemd's minimal environment, without changing PATH.
runtime=/home/admin/.bun/bin/bun
npm_cli=/home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/npm/bin/npm-cli.js
if [[ "${DRY_RUN:-}" = 1 ]]; then
  runtime=bun
else
  [[ -x "$runtime" ]] || fail 'managed Bun runtime is missing.'
fi
material_clone=/home/floor/material-next
material_state=/home/floor/.md3io-next-material
material_cache=/home/floor/.md3io-next-material-cache
material_failure=/home/floor/.md3io-next-material-failure
phase=decision
recorded=
[[ ! -f .preview-version ]] || recorded=$(cat .preview-version)
remote_next=$(git ls-remote --exit-code origin refs/heads/next) || fail 'cannot read origin/next.'
next_sha=${remote_next%%$'\t'*}
source_decision=npm
if [[ -d "$material_clone" ]]; then
  remote_material=$(git ls-remote --exit-code https://github.com/floor/material refs/heads/next) || fail 'cannot read material next.'
  material_head=${remote_material%%$'\t'*}
  source_decision=$("$runtime" "$script_dir/../src/server/preview-version.ts" source "$material_state" "$material_failure" "$material_clone" "$material_head" "$next_sha" "$recorded" "${DRY_RUN:-}") || fail 'source decision failed.'
fi
material_commit=
if [[ "$source_decision" != npm ]]; then
  IFS=$'\t' read -r action material_commit dispatch_mtime failed_phase <<<"$source_decision"
  tag=source
  version=$material_commit
  material_key=$material_commit
  install_plan="build or reuse material-$material_commit.tgz; install it with bun add --ignore-scripts"
  check_plan='verify bun.lock, the tarball SHA-512 and the installed material commit'
  if [[ -n "$failed_phase" ]]; then
    echo "skip: material $material_commit failed ($failed_phase); waiting for a new dispatch or a manual run"
  else
    echo "$action: material source $material_commit (md3.io next $next_sha)"
  fi
else
  phase=registry
  if [[ "${DRY_RUN:-}" = 1 ]]; then
    next=$(npm view material@next version) || fail 'cannot read material@next.'
    latest=$(npm view material@latest version) || fail 'cannot read material@latest.'
  else
    [[ -f "$npm_cli" ]] || fail 'managed npm CLI is missing.'
    next=$("$runtime" --bun "$npm_cli" view material@next version) || fail 'cannot read material@next.'
    latest=$("$runtime" --bun "$npm_cli" view material@latest version) || fail 'cannot read material@latest.'
  fi
  decision=$("$runtime" "$script_dir/../src/server/preview-version.ts" "$next" "$latest" "$next_sha" "$recorded") || fail 'version decision failed.'
  IFS=$'\t' read -r action version tag reason <<<"$decision"
  material_key=$version
  install_plan="bun add --ignore-scripts --exact material@$version"
  check_plan='verify bun.lock integrity against provenance'
  echo "$action: material@$tag $version; $reason (md3.io next $next_sha)"
fi
[[ "$action" = build ]] || exit 0
if [[ -z "$material_commit" ]]; then
  if [[ "${DRY_RUN:-}" = 1 ]]; then
    integrity=$(npm view "material@$version" dist.integrity) || fail 'cannot read material integrity.'
  else
    integrity=$("$runtime" --bun "$npm_cli" view "material@$version" dist.integrity) || fail 'cannot read material integrity.'
  fi
  phase=provenance
  expected_integrity=$("$runtime" "$script_dir/../src/server/preview-provenance.ts" verify "$version" "$integrity") || fail 'package provenance rejected; checkout unchanged.'
fi
if [[ "${DRY_RUN:-}" = 1 ]]; then
  printf '%s\n' "cd '$dir'" 'guard pm2-admin and require running md3.io-next' 'git fetch origin next' 'stage origin/next in a temporary worktree; keep the live checkout untouched' 'read the fetched full and short md3.io next SHAs' "$install_plan" "$check_plan" 'bun run build in the candidate' 'probe the candidate on an ephemeral loopback port and require its marker' 'snapshot the previous commit, package files, dependencies and build' 'promote the complete candidate; restore and reload the snapshot on any failure' 'guard pm2-admin and require running md3.io-next' 'pm2 reload md3.io-next' "require HTTP 200 and the material identity / next revision meta marker from http://127.0.0.1:4301/" "write two lines (material $material_key, fetched md3.io next SHA) to .preview-version only after HTTP 200"
  exit 0
fi
phase=daemon-preflight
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
require_known_app() {
  local known
  known=$(pm2 jlist | "$bun" -e 'const apps=JSON.parse(await Bun.stdin.text());process.stdout.write(apps.some(app=>app.name==="md3.io-next")?"yes":"no")') || fail 'cannot query the managed preview app.'
  [[ $known = yes ]] || fail 'md3.io-next is not a known managed app; never create it here.'
}

[[ -x "$bun" ]] || fail "Bun runtime is not executable: $bun"
[[ -f "$pm2_cli" && -x "$pm2_cli" ]] || fail "PM2 executable is missing: $pm2_cli"
guard_daemon
expected_daemon_pid=$daemon_pid
require_known_app


# A rollback may need to reload the existing app after the candidate has exited.
# Require that exact managed app to exist; never create a new app or daemon.
preview_reload_restored() {
  require_known_app
  pm2 reload md3.io-next > /dev/null || return 1
  guard_daemon
}

previous_commit=$(git rev-parse HEAD)
previous_short=$(git rev-parse --short HEAD)
[[ -d node_modules && ! -L node_modules && -d dist && ! -L dist && ! -L node_modules/material ]] || fail 'a regular last-good dependency and build tree is required.'
previous_material=$("$bun" -e '
  import { installedPreviewMaterial } from "./src/server/next-preview";
  import { sourcePreviewVersion } from "./src/server/preview-version";
  const pkg = installedPreviewMaterial(process.cwd());
  console.log(pkg.md3PreviewCommit ? sourcePreviewVersion(pkg.version, pkg.md3PreviewCommit) : pkg.version);
')
previous_marker="<meta name=\"md3-preview\" content=\"material $previous_material; next $previous_short\">"
# A down preview can heal from a fixed candidate. Its on-disk snapshot is still
# preserved; the new candidate must pass the same probe before any promotion.
if ! grep -Fq 'name="md3-preview"' src/server/next-preview.ts; then previous_marker=; fi
if ! preview_health http://127.0.0.1:4301/ "$previous_marker" 1; then
  echo "PREVIEW PRECHECK: current service is down or unhealthy; trying probed candidate next_sha=$next_sha material=$version" >&2
fi
changed=$(git diff --name-only)
while IFS= read -r name; do
  case "$name" in ''|package.json|bun.lock) ;; *) fail "unexpected tracked edit: $name" ;; esac
done <<<"$changed"

stage=
backup=
probe_pid=
promoted=0
complete=0
phase=fetch
built_sha=$next_sha
finish_preview() {
  local result=$? recovered=0
  trap - EXIT
  if [[ -n "$probe_pid" ]]; then kill "$probe_pid" 2>/dev/null || true; wait "$probe_pid" 2>/dev/null || true; fi
  if [[ $result != 0 && $complete != 1 ]]; then
    if [[ "$phase" = material-source ]]; then
      "$bun" "$script_dir/../src/server/preview-version.ts" source-failed "$material_failure" "$material_commit" "$phase" "$dispatch_mtime" ||
        echo 'Could not record the failed material source build.' >&2
    fi
    if preview_recover_failure "$result" "$phase" "$built_sha" "$version" "$dir" "$backup" "$previous_commit" "$previous_marker" "$promoted"; then recovered=1; fi
  fi
  if [[ -n "$stage" && ( $complete = 1 || $recovered = 1 || $promoted = 0 ) ]]; then
    git -C "$dir" worktree remove --force "$stage" || echo "Candidate cleanup failed; inspect $stage" >&2
  fi
  exit "$result"
}
trap finish_preview EXIT

git fetch origin next
built_sha=$(git rev-parse origin/next)
stage=$(mktemp -d "$dir/.preview-stage.XXXXXX")
git worktree add --detach "$stage" "$built_sha"
built_short=$(git -C "$stage" rev-parse --short HEAD)
phase=candidate-install
(cd "$stage" && "$bun" install --frozen-lockfile --ignore-scripts)
if [[ -n "$material_commit" ]]; then
  phase=material-source
  artifact=$("$bun" "$script_dir/material-from-source.ts" build "$material_commit" "$material_cache")
  IFS=$'\t' read -r tarball integrity <<<"$artifact"
  phase=candidate-install
  version=$("$bun" "$script_dir/material-from-source.ts" install "$material_commit" "$tarball" "$integrity" "$stage")
else
  (cd "$stage" && "$bun" add --ignore-scripts --exact "material@$version")
  "$bun" "$script_dir/../src/server/preview-provenance.ts" lock "$version" "$expected_integrity" "$stage/bun.lock"
fi
marker="<meta name=\"md3-preview\" content=\"material $version; next $built_short\">"
phase=candidate-build
(cd "$stage" && "$bun" run build)
phase=candidate-health
(cd "$stage" && exec env HOST=127.0.0.1 PORT=0 MD3_PREVIEW=next "$bun" server.ts) > "$stage/.probe.log" 2>&1 &
probe_pid=$!
probe_url=
for ((attempt=0; attempt<30; attempt++)); do
  probe_url=$(sed -n 's/^md3.io ready at \(http:\/\/127\.0\.0\.1:[0-9][0-9]*\/\)$/\1/p' "$stage/.probe.log" | tail -1)
  [[ -z $probe_url ]] || break
  kill -0 "$probe_pid" 2>/dev/null || fail 'candidate stopped before becoming ready.'
  sleep 1
done
[[ -n $probe_url ]] && preview_health "$probe_url" "$marker" 3 || fail 'candidate failed its identity health check; live build is unchanged.'
kill "$probe_pid" 2>/dev/null || true
wait "$probe_pid" 2>/dev/null || true
probe_pid=

phase=promotion
backup="$stage/.previous"
mkdir "$backup"
cp package.json bun.lock "$backup/"
[[ ! -f .preview-version ]] || cp .preview-version "$backup/.preview-version"
# Retain previous content-addressed assets for already open pages during reload.
"$bun" "$script_dir/preview-retain-assets.ts" "$dir/dist" "$stage/dist"
promoted=1
mv node_modules "$backup/node_modules"
mv dist "$backup/dist"
git reset --hard "$built_sha"
cp "$stage/package.json" "$stage/bun.lock" "$dir/"
mv "$stage/node_modules" "$dir/node_modules"
mv "$stage/dist" "$dir/dist"
phase=reload
require_known_app
pm2 reload md3.io-next > /dev/null
guard_daemon
phase=live-health
preview_health http://127.0.0.1:4301/ "$marker" 30 || fail 'promoted candidate failed its identity health check.'
phase=record
version_file="$stage/.new-preview-version"
printf '%s\n' "$material_key" "$built_sha" > "$version_file"
mv -f "$version_file" .preview-version
complete=1
echo "Preview material@$tag $version and md3.io next $built_sha answer 200; both recorded."
exit 0
}
