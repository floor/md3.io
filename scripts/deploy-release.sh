# Included in the exact script deploy.sh sends to the remote Bash.
# All release work is outside the live checkout; only activation changes its path.
live="$site_dir/$app"
releases="$site_dir/$app-releases"
origin=https://github.com/floor/md3.io.git
valid_sha() { [[ "$1" =~ ^[0-9a-f]{40}$ ]]; }
remote_tip() {
  local line
  line=$(git ls-remote --exit-code "$origin" "refs/heads/$branch") || return 1
  local tip=${line%%$'\t'*}
  valid_sha "$tip" || return 1
  printf '%s\n' "$tip"
}
ready() {
  local rev=$1 why=$2 release
  valid_sha "$rev" || return 1
  release="$releases/$rev"
  [[ -d "$release" && ! -L "$release" && -d "$release/.git" && ! -L "$release/.git"
     && -d "$release/dist" && ! -L "$release/dist" && -d "$release/node_modules" && ! -L "$release/node_modules"
     && -f "$releases/.$rev.ready" && ! -L "$releases/.$rev.ready" ]] || return 1
  [[ "$(git -C "$release" rev-parse --verify HEAD)" = "$rev" ]] || return 1
  case "$(cat "$releases/.$rev.ready"):$why" in
    built:*) git -C "$release" diff --quiet "$rev" -- ;;
    previous:rollback) return 0 ;;
    *) return 1 ;;
  esac
}
trash_release() {
  local path=$1 marker=${2:-} discard
  [[ ! -L "$releases/.trash" ]] || return 1
  mkdir -p -- "$releases/.trash" || return 1
  discard=$(mktemp -d "$releases/.trash/discard.XXXXXX") || return 1
  mv -T -- "$path" "$discard/release" || return 1
  if [[ -f "$marker" || -L "$marker" ]]; then
    mv -T -- "$marker" "$discard/ready"
  fi
}
install_candidate() {
  local dir=$1
  if [[ -z "$tarball" ]]; then
    (cd "$dir" && "$bun" install --frozen-lockfile)
    return
  fi
  # Only the disposable installer sees a file locator. Bun still checks the
  # full dependency graph against the lock and the release keeps both files.
  local installer="$stage/installer"
  mkdir -- "$installer"
  cp -- "$tarball" "$installer/material.tgz"
  (
    cd "$installer"
    "$bun" -e '
      const [source] = process.argv.slice(1);
      const manifest = await Bun.file(source + "/package.json").json();
      const lock = Bun.JSONC.parse(await Bun.file(source + "/bun.lock").text());
      const version = manifest.dependencies.material;
      const old = lock.packages.material;
      const integrity = "sha512-" + new Bun.CryptoHasher("sha512").update(await Bun.file("material.tgz").arrayBuffer()).digest("base64");
      if (lock.workspaces[""].dependencies.material !== version || old.length !== 4
        || old[0] !== "material@" + version || old[1] !== "" || old[3] !== integrity) {
        throw new Error("Candidate tarball does not match the registry lock");
      }
      const tarball = process.cwd() + "/material.tgz";
      manifest.dependencies.material = tarball;
      lock.workspaces[""].dependencies.material = tarball;
      lock.packages.material = ["material@" + tarball, old[2], old[3]];
      await Bun.write("package.json", JSON.stringify(manifest));
      await Bun.write("bun.lock", JSON.stringify(lock));
    ' "$dir"
    "$bun" install --frozen-lockfile
    "$bun" -e '
      const installed = await Bun.file("node_modules/material/package.json").json();
      const expected = await Bun.file(process.argv[1] + "/package.json").json();
      if (installed.name !== "material" || installed.version !== expected.dependencies.material) process.exit(1);
    ' "$dir"
    mv -- node_modules "$dir/node_modules"
  )
}
prebuild() (
  local rev=$1 dest="$releases/$1" tree parent parent_tree
  ready "$rev" switch && { echo "Already pre-built: $rev"; return; }
  [[ ! -e "$dest" && ! -L "$dest" ]] || fail 'release directory exists without a valid build marker.'
  stage=$(mktemp -d "$releases/.prebuild.XXXXXX")
  trap 'result=$?; trap - EXIT; trash_release "$stage" || true; exit "$result"' EXIT
  local candidate="$stage/checkout"
  git init -q "$candidate"
  git -C "$candidate" remote add origin "$origin"
  git -C "$candidate" fetch -q --no-tags origin "$rev"
  git -C "$candidate" checkout -q --detach "$rev"

  # A signed candidate and its merge commit may have the same tree. Keep the
  # merge commit as HEAD (used by preview metadata), and reuse the built assets.
  tree=$(git -C "$candidate" rev-parse 'HEAD^{tree}')
  parent=$(git -C "$candidate" rev-parse -q --verify 'HEAD^2' || true)
  if [[ -n "$parent" && -z "$tarball" ]] && ready "$parent" switch; then
    parent_tree=$(git -C "$releases/$parent" rev-parse 'HEAD^{tree}')
    if [[ "$tree" = "$parent_tree" ]]; then
      cp -a --reflink=auto -- "$releases/$parent/dist" "$releases/$parent/node_modules" "$candidate/"
    fi
  fi
  if [[ ! -d "$candidate/dist" ]]; then
    install_candidate "$candidate"
    # The photos the live site has encoded are taken over; the build checks each one.
    (cd "$candidate" && MD3_PHOTOS_FROM="$live/dist" "$bun" run build)
  fi
  [[ -d "$candidate/dist" && -d "$candidate/node_modules" ]] || fail 'build did not produce the release files.'
  git -C "$candidate" diff --quiet "$rev" -- || fail 'build changed tracked release files.'
  mv -T -- "$candidate" "$dest"
  if ! { printf 'built\n' > "$stage/ready" && mv -Tf -- "$stage/ready" "$releases/.$rev.ready"; }; then
    trash_release "$dest"
    fail 'cannot record the pre-built release.'
  fi
  echo "Pre-built: $rev"
)

running_pids() {
  local app_pid
  app_pids=$(pm2 pid "$app") || return 1
  [[ -n "$app_pids" ]] || return 1
  while IFS= read -r app_pid; do
    [[ "$app_pid" =~ ^[1-9][0-9]*$ ]] || return 1
  done <<<"$app_pids"
}
check_site() {
  local target=$1 i pid root button
  for ((i=0; i<30; i++)); do
    if running_pids; then
      local serving=1
      while IFS= read -r pid; do
        [[ "$(readlink "/proc/$pid/cwd" 2>/dev/null)" = "$target" ]] || serving=0
      done <<<"$app_pids"
      if [[ "$serving" = 1 ]]; then
        root=$(curl --noproxy '*' -s --max-time 2 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/" || true)
        button=$(curl --noproxy '*' -s --max-time 2 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/components/button/" || true)
        [[ "$root" = 200 && "$button" = 200 ]] && return 0
      fi
    fi
    sleep 1
  done
  return 1
}
exchange_paths() {
  # First activation exchanges the old real checkout and the new symlink in
  # one rename. If the filesystem cannot exchange them, the live path stays put.
  python3 - "$1" "$2" <<'PYTHON'
import ctypes, os, sys
libc = ctypes.CDLL(None, use_errno=True)
if libc.renameat2(-100, os.fsencode(sys.argv[1]), -100, os.fsencode(sys.argv[2]), 2):
    errno = ctypes.get_errno()
    raise OSError(errno, os.strerror(errno))
PYTHON
}
point_at() {
  local link="$stage/live"
  ln -s -- "$1" "$link" && mv -Tf -- "$link" "$live"
}
keep_three() {
  local active=$1 previous=$2 path rev retained=2
  while IFS= read -r path; do
    rev=${path##*/}
    valid_sha "$rev" || continue
    [[ "$rev" != "$active" && "$rev" != "$previous" ]] || continue
    if ((retained < 3)); then
      retained=$((retained + 1))
    else
      trash_release "$path" "$releases/.$rev.ready" || { echo "Could not move $rev and its marker to release trash." >&2; return 0; }
    fi
  done < <(find "$releases" -maxdepth 1 -type d -printf '%T@ %p\n' | sort -rn | cut -d ' ' -f2-)
}
activate() (
  local rev=$1 reason=$2 tip old old_path bootstrap=0 prebuilt=0 bootstrap_marker= destination="$releases/$1"
  if [[ "$reason" = switch ]]; then
    tip=$(remote_tip) || fail "cannot read origin/$branch."
    [[ "$rev" = "$tip" ]] || fail "requested release is not origin/$branch."
  fi
  ready "$rev" "$reason" || { echo "Refusing deploy: $rev is not pre-built." >&2; return 3; }
  require_pm2
  running_pids || fail "$app is not a known running PM2 process."
  [[ -d "$live" ]] || fail 'live checkout is missing.'
  old=$(git -C "$live" rev-parse --verify HEAD) || fail 'cannot resolve the live commit.'
  valid_sha "$old" || fail 'invalid live commit.'
  old_path="$releases/$old"
  if [[ -L "$live" ]]; then
    [[ "$(readlink "$live")" = "$old_path" ]] && ready "$old" rollback || fail 'live path is not a known release.'
    if [[ "$old" = "$rev" ]]; then
      check_site "$destination" || fail 'the active release is unhealthy.'
      echo "Already live: $rev"
      return
    fi
  else
    [[ -d "$live/.git" && ! -L "$live/.git" && ! -L "$live/dist" && ! -L "$live/node_modules" ]] || fail 'live checkout is not a regular clone and build.'
    [[ -d "$live/dist" && -d "$live/node_modules" ]] || fail 'the live checkout has no build to keep.'
    if [[ "$old" = "$rev" ]]; then
      check_site "$live" || fail 'the live checkout is at the requested commit but unhealthy.'
      echo "Already live: $rev, in the plain checkout."
      return
    fi
    # The live commit may have been pre-built too. What runs is the checkout,
    # whose dependencies and build can differ: it takes that release's place.
    if [[ -e "$old_path" || -L "$old_path" ]]; then
      ready "$old" switch || fail 'the live commit has a release directory, but it is not a valid build.'
      prebuilt=1
    fi
    bootstrap=1
  fi
  stage=$(mktemp -d "$releases/.switch.XXXXXX")
  # The old process's cwd survives the rename. Restore its original pointer
  # and reload the same managed app if candidate reload or health checks fail.
  recover() {
    local status=$?
    trap - EXIT
    trap '' INT TERM HUP
    if [[ "$status" != 0 && "$(readlink "$live" || true)" = "$destination" ]]; then
      echo "Activation failed. Restoring $old." >&2
      if { [[ "$bootstrap" = 1 ]] && exchange_paths "$live" "$old_path"; } || { [[ "$bootstrap" = 0 ]] && point_at "$old_path"; }; then
        local restored="$old_path"
        [[ "$bootstrap" = 0 ]] || restored="$live"
        if ! pm2 reload "$app" >/dev/null || ! check_site "$restored"; then
          echo "The old path was restored, but $app did not recover." >&2
        fi
      else
        echo 'Could not restore the old live path.' >&2
      fi
    fi
    if [[ "$bootstrap" = 1 && -L "$old_path" && "$(readlink "$old_path")" = "$destination" ]]; then
      unlink "$old_path" || echo 'Could not remove the temporary rollback link.' >&2
    fi
    if [[ -d "$stage/prebuilt" && ! -e "$old_path" && ! -L "$old_path" ]]; then
      mv -T -- "$stage/prebuilt" "$old_path" || echo "Could not put the pre-built $old back." >&2
      if [[ -f "$stage/prebuilt-ready" ]]; then mv -Tf -- "$stage/prebuilt-ready" "$releases/.$old.ready" || true; fi
    fi
    # If recovery left a real rollback checkout, keep its marker with it.
    if [[ -d "$old_path" && ! -L "$old_path" ]]; then bootstrap_marker=; fi
    trash_release "$stage" "$bootstrap_marker" || echo 'Could not move the temporary switch state to release trash.' >&2
    exit "$status"
  }
  trap recover EXIT
  trap 'exit 1' INT TERM HUP
  if [[ "$reason" = switch ]]; then
    tip=$(remote_tip) || fail "cannot recheck origin/$branch."
    [[ "$rev" = "$tip" ]] || fail "origin/$branch moved before activation."
  fi
  if [[ "$bootstrap" = 1 ]]; then
    if [[ "$prebuilt" = 1 ]]; then
      mv -T -- "$old_path" "$stage/prebuilt"
      mv -T -- "$releases/.$old.ready" "$stage/prebuilt-ready"
    fi
    bootstrap_marker="$releases/.$old.ready"
    printf 'previous\n' > "$stage/previous-ready"
    mv -Tf -- "$stage/previous-ready" "$bootstrap_marker"
    ln -s -- "$destination" "$old_path"
    exchange_paths "$live" "$old_path"
  else
    point_at "$destination"
  fi
  pm2 reload "$app" >/dev/null || fail "could not reload $app."
  check_site "$destination" || fail 'the reloaded release did not serve both health URLs.'
  # The switch is done once PREVIOUS names the old release: no signal may stop
  # it halfway and bring the old path back under the new record.
  trap '' INT TERM HUP
  printf '%s\n' "$old" > "$stage/PREVIOUS"
  mv -Tf -- "$stage/PREVIOUS" "$releases/PREVIOUS"
  trap - EXIT INT TERM HUP
  trash_release "$stage" || true
  keep_three "$rev" "$old"
  echo "$app serves $rev. Previous: $old"
)

# A plain preview checkout belongs to its updater, which builds each merge with
# material from source. A release would be a second build, with material from
# npm, and once it is live the updater stops.
refuse_plain_next() {
  [[ "$app" = md3.io-next && "$mode" != to-updater && "$next_release" != 1 && -d "$live" && ! -L "$live" ]] || return 0
  fail 'next.md3.io is a plain checkout, and scripts/preview-next.sh builds each merge into next. Nothing was built or changed. To hand it over to releases on purpose, set DEPLOY_NEXT_RELEASE=1; the README says how to return.'
}
# The live release becomes a plain checkout again, for the updater. It is
# copied, and the copy takes the link's place in one rename: the process that
# runs keeps serving from the release folder until the updater reloads it.
return_to_updater() (
  local release
  [[ -L "$live" ]] || { [[ -d "$live" ]] || fail 'live checkout is missing.'; echo 'next.md3.io is a plain checkout already.'; return; }
  release=$(readlink "$live")
  [[ "$release" = "$releases/${release##*/}" ]] && ready "${release##*/}" rollback || fail 'live path is not a known release.'
  stage=$(mktemp -d "$releases/.plain.XXXXXX")
  trap 'result=$?; trap - EXIT; trash_release "$stage" || true; exit "$result"' EXIT
  cp -a --reflink=auto -- "$release" "$stage/checkout"
  exchange_paths "$live" "$stage/checkout"
  echo "next.md3.io is a plain checkout at ${release##*/}. Its updater builds the current next at the next push or hourly check."
)

# Stable activation and the in-place fallback share a read-only lock on the
# existing parent. The fallback can check PM2 and the checkout without writes.
if [[ "$app" = md3.io ]]; then
  [[ -d "$site_dir" ]] || fail "checkout is missing or inaccessible: $live"
  # The installed guard holds fd 7 while it calls an older release's deploy
  # scripts. New manual operations take the same outer lock before touching a hold.
  guard_lock="$site_dir/.md3io-stable-guard.lock"
  [[ ! -L "$guard_lock" ]] || fail 'stable guard lock must not be a symlink.'
  if [[ "${MD3_STABLE_GUARD_LOCKED:-}" != 1 ]]; then
    exec 7<>"$guard_lock"
    flock -x 7
  fi
  stable_lock="$site_dir/.md3io-stable-deploy.lock"
  [[ ! -L "$stable_lock" ]] || fail 'stable deploy lock must not be a symlink.'
  exec 8<>"$stable_lock"
  flock -x 8
  exec 9<"$site_dir"
  flock -x 9
  if [[ "$mode" = release-hold ]]; then release_stable_hold; exit 0; fi
  if [[ "$mode" != rollback && "$mode" != prebuild ]]; then
    held=0
    judgment=$(check_stable_hold "$sha" "$mode") || held=$?
    stable_hold_snapshot=
    case "$held" in
      0) ;;
      20) stable_hold_snapshot=$judgment ;;
      10)
        if [[ "$mode" = automatic ]]; then printf '%s\n' "$judgment"; exit 0; fi
        exit 1 ;;
      *) exit 1 ;;
    esac
    if [[ "$mode" = automatic && -d "$live" && "$(git -C "$live" rev-parse --verify HEAD 2>/dev/null || true)" = "$sha" ]]; then
      if [[ "${MD3_STABLE_GUARD_LOCKED:-}" != 1 ]]; then complete_stable_hold "$sha" "$stable_hold_snapshot"; fi
      echo "current: md3.io main $sha"
      exit 0
    fi
  fi
  if [[ "$mode" = legacy && ! -L "$live" ]]; then
    legacy_deploy
  fi
else
  # The preview updater uses this lock for its in-place changes. Acquire it
  # before activation and never open a symlink. Refuse at once if that is clear
  # already, and again under the lock, when nothing else can change the path.
  refuse_plain_next
  preview_lock="$site_dir/.md3io-next-preview.lock"
  [[ ! -L "$preview_lock" ]] || fail 'preview update lock must not be a symlink.'
  exec 8<>"$preview_lock"
  flock -x 8
  refuse_plain_next
  # A prebuild does not touch the live path: the updater need not wait for it.
  if [[ "$mode" = prebuild ]]; then exec 8>&-; fi
fi
[[ -x "$bun" ]] || fail "Bun runtime is not executable: $bun"
[[ ! -L "$releases" ]] || fail 'release directory must not be a symlink.'
mkdir -p -- "$releases"
if [[ "$app" = md3.io-next ]]; then
  [[ ! -L "$releases/.deploy.lock" ]] || fail 'release lock must not be a symlink.'
  exec 9<>"$releases/.deploy.lock"
  flock -x 9
fi
case "$mode" in
  automatic) prebuild "$sha"; activate "$sha" switch ;;
  prebuild) prebuild "$sha" ;;
  switch) activate "$sha" switch ;;
  to-updater) return_to_updater ;;
  rollback)
    [[ -f "$releases/PREVIOUS" && ! -L "$releases/PREVIOUS" ]] || fail 'no previous release is recorded.'
    previous=$(cat "$releases/PREVIOUS")
    valid_sha "$previous" || fail 'invalid previous release.'
    if [[ "$app" = md3.io ]]; then
      ready "$previous" rollback || fail 'previous release is not ready.'
      write_stable_hold
    fi
    activate "$previous" rollback
    ;;
  legacy)
    sha=$(remote_tip) || fail "cannot read origin/$branch."
    prebuild "$sha"
    activate "$sha" switch
    ;;
esac
if [[ "$app" = md3.io && "$mode" = automatic && "${MD3_STABLE_GUARD_LOCKED:-}" != 1 ]]; then
  complete_stable_hold "$sha" "$stable_hold_snapshot"
fi
