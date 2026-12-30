#!/usr/bin/env bash
# Run only in the dedicated preview checkout. Never start a PM2 daemon or app.
# Operator setup, through the guarded systemd-owned PM2 daemon only, from the preview checkout:
#   pm2 start ecosystem.next.config.cjs && pm2 save
# That file starts the preview app (bun server.ts, as production, on 127.0.0.1:4301 with MD3_PREVIEW=next).
# Updates run on signed GitHub webhooks (src/server/webhook-listener.ts) plus the hourly check
# (scripts/webhook-hourly-check.sh).
set -euo pipefail

# Bash parses this entire block before executing it: reset may replace this file.
{
fail() { echo "Preview failed: $*" >&2; exit 1; }
# Keep this lock outside the checkout so reset cannot replace its inode.
# Dry runs only read state and must not create even a lock file.
if [[ "${DRY_RUN:-}" != 1 ]]; then
  preview_lock="${PREVIEW_LOCK_FILE:-/home/floor/.md3io-next-preview.lock}"
  [[ ! -L "$preview_lock" ]] || fail 'preview update lock must not be a symlink.'
  exec 9<>"$preview_lock"
  if [[ "${PREVIEW_LOCK_WAIT:-}" = 1 ]]; then
    flock -x 9
  else
    flock -n 9 || { echo 'skip: another preview update is running'; exit 0; }
  fi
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
addons_clone=/home/floor/material-addons-main
addons_state=/home/floor/.md3io-next-addons
addons_cache=/home/floor/.md3io-next-addons-cache
addons_failure=/home/floor/.md3io-next-addons-failure
version_tool="$script_dir/../src/server/preview-version.ts"
phase=decision
recorded=
[[ ! -f .preview-version ]] || recorded=$(cat .preview-version)
{
  read -r running_material
  read -r running_site
  read -r running_addons
} <<<"$recorded" || true
# Two-line records predate add-ons source builds.
running_material=${running_material:-}
running_site=${running_site:-}
running_addons=${running_addons:-}
[[ "$running_addons" =~ ^[0-9a-f]{40}$ ]] || running_addons=
remote_next=$(git ls-remote --exit-code origin refs/heads/next) || fail 'cannot read origin/next.'
next_sha=${remote_next%%$'\t'*}

registry_material() {
  local next latest decision
  if [[ "${DRY_RUN:-}" = 1 ]]; then
    next=$(npm view material@next version) || return 1
    latest=$(npm view material@latest version) || return 1
  else
    [[ -f "$npm_cli" ]] || return 1
    next=$("$runtime" --bun "$npm_cli" view material@next version) || return 1
    latest=$("$runtime" --bun "$npm_cli" view material@latest version) || return 1
  fi
  decision=$("$runtime" "$version_tool" "$next" "$latest" "$next_sha" "$running_material"$'\n'"$running_site") || return 1
  IFS=$'\t' read -r action version tag reason <<<"$decision"
  material_key=$version
}

material_commit=
material_head=
material_blocked=
source_decision=
if [[ -d "$material_clone" ]]; then
  if remote_material=$(git ls-remote --exit-code https://github.com/floor/material refs/heads/next) &&
    source_decision=$("$runtime" "$version_tool" source "$material_state" "$material_failure" "$material_clone" "${remote_material%%$'\t'*}" "$next_sha" "$running_material"$'\n'"$running_site" "${DRY_RUN:-}"); then
    IFS=$'\t' read -r action material_head dispatch_mtime failed_phase <<<"$source_decision"
    if [[ -n "$failed_phase" ]]; then
      echo "skip: material $material_head failed ($failed_phase); waiting for a new dispatch or a manual run"
      material_blocked=1
    else
      material_commit=$material_head
    fi
  else
    echo 'Could not refresh material next; using the last verified installation.' >&2
    material_blocked=1
  fi
fi
if [[ -n "$material_blocked" && "$running_material" =~ ^[0-9a-f]{40}$ ]]; then
  material_commit=$running_material
fi
if [[ -n "$material_commit" ]]; then
  tag=source
  version=$material_commit
  material_key=$material_commit
  action=skip
  if [[ "$material_key" != "$running_material" || "$next_sha" != "$running_site" ]]; then action=build; fi
  echo "$action: material source $material_commit (md3.io next $next_sha)"
else
  [[ -z "$material_blocked" ]] || echo 'No last-good material source build; using the verified registry package.'
  registry_material || fail 'cannot select a verified material registry version.'
  echo "$action: material@$tag $version; $reason (md3.io next $next_sha)"
fi

addons_commit=$running_addons
if [[ -d "${addons_clone:-}" ]]; then
  if remote_addons=$(git ls-remote --exit-code https://github.com/floor/material-addons refs/heads/next) &&
    addons_head=$("$runtime" "$version_tool" addons "$addons_state" "$addons_clone" "${remote_addons%%$'\t'*}" "${DRY_RUN:-}"); then
    if blocked=$("$runtime" "$version_tool" addons-failure "$addons_failure" "$addons_head" "$next_sha" "$material_key") && [[ -z "$blocked" ]]; then
      addons_commit=$addons_head
    else
      echo "skip: material-addons $addons_head failed (${blocked:-state}); retaining the last good add-ons package" >&2
    fi
  else
    echo 'Could not refresh material-addons next; using the last verified installation.' >&2
  fi
fi
[[ "$addons_commit" = "$running_addons" ]] || action=build
[[ "$action" = build ]] || exit 0

verify_registry_material() {
  local integrity
  if [[ "${DRY_RUN:-}" = 1 ]]; then
    integrity=$(npm view "material@$version" dist.integrity) || return 1
  else
    integrity=$("$runtime" --bun "$npm_cli" view "material@$version" dist.integrity) || return 1
  fi
  expected_integrity=$("$runtime" "$script_dir/../src/server/preview-provenance.ts" verify "$version" "$integrity")
}

phase=provenance
if [[ -z "$material_commit" ]]; then
  verify_registry_material || fail 'package provenance rejected; checkout unchanged.'
fi
if [[ "${DRY_RUN:-}" = 1 ]]; then
  if [[ -n "$material_commit" ]]; then
    install_plan="build or reuse material-$material_commit.tgz; install it with bun add --ignore-scripts"
  else
    install_plan="bun add --ignore-scripts --exact material@$version"
  fi
  printf '%s\n' "cd '$dir'" 'guard pm2-admin and require running md3.io-next' 'git fetch origin next' 'stage origin/next in a temporary worktree; keep the live checkout untouched' "$install_plan"
  [[ -z "$addons_commit" ]] || echo "build or reuse material-addons-$addons_commit.tgz and install it after material"
  printf '%s\n' 'bun run build in the candidate' 'probe the candidate on an ephemeral loopback port and require its marker' 'snapshot the previous commit, package files, dependencies and build' 'promote the complete candidate; restore and reload the snapshot on any failure' 'guard pm2-admin and require running md3.io-next' 'pm2 reload md3.io-next' "require HTTP 200 and the material, add-ons and next revision marker from http://127.0.0.1:4301/" "record all running revisions only after HTTP 200"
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
previous_addons=
if grep -Fq 'function installedPreviewAddons' src/server/next-preview.ts; then
  previous_addons=$("$bun" -e '
    import { installedPreviewAddons } from "./src/server/next-preview";
    process.stdout.write(installedPreviewAddons(process.cwd()) ?? "");
  ')
fi
previous_marker="<meta name=\"md3-preview\" content=\"material $previous_material${previous_addons:+; material-addons $previous_addons}; next $previous_short\">"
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
install_source_material() {
  local artifact tarball integrity
  artifact=$("$bun" "$script_dir/material-from-source.ts" build "$material_commit" "$material_cache") || return 1
  IFS=$'\t' read -r tarball integrity <<<"$artifact"
  version=$("$bun" "$script_dir/material-from-source.ts" install "$material_commit" "$tarball" "$integrity" "$stage")
}

if [[ -n "$material_commit" ]]; then
  phase=material-source
  if ! install_source_material; then
    if [[ "$material_commit" = "$material_head" ]]; then
      fail_out=$("$bun" "$version_tool" source-failed "$material_failure" "$material_commit" "$phase" "$dispatch_mtime" 2>/dev/null) ||
        echo 'Could not record the failed material source build.' >&2
      IFS=$'\t' read -r fail_count fail_alert <<<"${fail_out:-}"
      if [[ "${fail_alert:-}" = alert ]]; then
        alert_msg="next.md3.io preview build failed ${fail_count} times in a row for material ${material_commit:0:8} (phase: ${phase})."
        if [[ -n "${PREVIEW_ALERT_CMD:-}" ]]; then
          eval "$PREVIEW_ALERT_CMD" || true
        elif command -v team1 >/dev/null 2>&1; then
          team1 send orchestrator@md3-io "$alert_msg" >/dev/null 2>&1 || true
        else
          echo "ALERT: $alert_msg" >&2
        fi
      fi
    fi
    # Undo an unsuccessful install before trying the last known source or registry package.
    git -C "$stage" restore -- package.json bun.lock
    (cd "$stage" && "$bun" install --frozen-lockfile --ignore-scripts)
    if [[ "$running_material" =~ ^[0-9a-f]{40}$ && "$running_material" != "$material_commit" ]]; then
      material_commit=$running_material
      material_key=$material_commit
      install_source_material || fail 'last-good material source installation failed.'
    else
      material_commit=
      registry_material && verify_registry_material || fail 'registry fallback provenance rejected.'
    fi
  fi
fi
if [[ -z "$material_commit" ]]; then
  phase=candidate-install
  (cd "$stage" && "$bun" add --ignore-scripts --exact "material@$version")
  "$bun" "$script_dir/../src/server/preview-provenance.ts" lock "$version" "$expected_integrity" "$stage/bun.lock"
fi

addons_version=
install_source_addons() {
  local artifact tarball integrity
  artifact=$("$bun" "$script_dir/material-from-source.ts" addons-build "$addons_commit" "$addons_cache" "$stage") || return 1
  IFS=$'\t' read -r tarball integrity <<<"$artifact"
  addons_version=$("$bun" "$script_dir/material-from-source.ts" addons-install "$addons_commit" "$tarball" "$integrity" "$stage")
}

record_addons_failure() {
  "$bun" "$version_tool" addons-failed "$addons_failure" "$addons_commit" "$phase" "$built_sha" "$material_key" ||
    echo 'Could not record the failed material-addons build.' >&2
}

restore_registry_addons() {
  cp "$stage/.before-addons/package.json" "$stage/.before-addons/bun.lock" "$stage/"
  rm -rf -- "$stage/node_modules/material-addons"
  (cd "$stage" && "$bun" install --frozen-lockfile --ignore-scripts)
  addons_version=
}

build_and_probe() {
  local probe_url= attempt
  phase=candidate-build
  # The photos the live preview has encoded are taken over; the build checks each one.
  (cd "$stage" && MD3_PHOTOS_FROM="$dir/dist" "$bun" run build) || return 1
  marker="<meta name=\"md3-preview\" content=\"material $version${addons_version:+; material-addons $addons_version}; next $built_short\">"
  phase=candidate-health
  (cd "$stage" && exec env HOST=127.0.0.1 PORT=0 MD3_PREVIEW=next "$bun" server.ts) > "$stage/.probe.log" 2>&1 &
  probe_pid=$!
  for ((attempt=0; attempt<30; attempt++)); do
    probe_url=$(sed -n 's/^md3.io ready at \(http:\/\/127\.0\.0\.1:[0-9][0-9]*\/\)$/\1/p' "$stage/.probe.log" | tail -1)
    [[ -z $probe_url ]] || break
    kill -0 "$probe_pid" 2>/dev/null || break
    sleep 1
  done
  local result=1
  if [[ -n $probe_url ]] && preview_health "$probe_url" "$marker" 3; then result=0; fi
  kill "$probe_pid" 2>/dev/null || true
  wait "$probe_pid" 2>/dev/null || true
  probe_pid=
  return "$result"
}

if [[ -n "$addons_commit" ]]; then
  # The updated material or site may differ from the inputs used when polling.
  blocked=$("$bun" "$version_tool" addons-failure "$addons_failure" "$addons_commit" "$built_sha" "$material_key") ||
    fail 'cannot read the material-addons failure state.'
  [[ -z "$blocked" ]] || addons_commit=$running_addons
fi
candidate_ready=0
if [[ -n "$addons_commit" && "$addons_commit" != "$running_addons" ]]; then
  mkdir "$stage/.before-addons"
  cp "$stage/package.json" "$stage/bun.lock" "$stage/.before-addons/"
  phase=addons-source
  if install_source_addons && build_and_probe; then
    candidate_ready=1
  else
    record_addons_failure
    restore_registry_addons
    addons_commit=$running_addons
  fi
fi
if [[ "$candidate_ready" = 0 ]]; then
  if [[ -n "$addons_commit" ]]; then
    phase=addons-source
    install_source_addons || fail 'last-good material-addons installation failed.'
  fi
  build_and_probe || fail 'candidate failed its build or identity check; live build is unchanged.'
fi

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
[[ -z "$addons_commit" ]] || printf '%s\n' "$addons_commit" >> "$version_file"
mv -f "$version_file" .preview-version
complete=1
echo "Preview material@$tag $version and md3.io next $built_sha answer 200; both recorded."
exit 0
}
