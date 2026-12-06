#!/usr/bin/env bash
# Functions are loaded before the checkout can move. Only preview-owned paths
# are passed here; neither function knows the production checkout or app.
preview_health() {
  local url=$1 marker=$2 attempts=${3:-30} response code body attempt
  for ((attempt=0; attempt<attempts; attempt++)); do
    response=$(curl --max-time 5 -s -w $'\n%{http_code}' "$url" || true)
    code=${response##*$'\n'}; body=${response%$'\n'*}
    if [[ $code = 200 ]] && { [[ -z $marker ]] || grep -Fq "$marker" <<<"$body"; }; then return 0; fi
    [[ $attempt -ge $((attempts - 1)) ]] || sleep 1
  done
  return 1
}

preview_restore_files() {
  local checkout=$1 backup=$2 previous_commit=$3 name
  git -C "$checkout" reset --quiet --hard "$previous_commit" || return 1
  for name in package.json bun.lock; do
    cp "$backup/$name" "$checkout/$name" || return 1
  done
  for name in node_modules dist; do
    if [[ -d "$backup/$name" ]]; then
      if [[ -e "$checkout/$name" || -L "$checkout/$name" ]]; then
        mv "$checkout/$name" "$backup/failed-$name" || return 1
      fi
      mv "$backup/$name" "$checkout/$name" || return 1
    fi
  done
  if [[ -f "$backup/.preview-version" ]]; then
    cp "$backup/.preview-version" "$checkout/.preview-version" || return 1
  elif [[ -e "$checkout/.preview-version" ]]; then
    mv "$checkout/.preview-version" "$backup/failed-preview-version" || return 1
  fi
}

# Callbacks keep PM2 guards in the updater and allow a real-file/HTTP regression
# test to exercise recovery without invoking PM2 or any privileged operation.
preview_rollback() {
  local checkout=$1 backup=$2 previous_commit=$3 previous_marker=$4
  preview_restore_files "$checkout" "$backup" "$previous_commit" || return 1
  preview_reload_restored || return 1
  preview_health "${preview_health_url:-http://127.0.0.1:4301/}" "$previous_marker" 30 || return 1
}

preview_log_failure() {
  printf 'PREVIEW UPDATE FAILED: stage=%s next_sha=%s material=%s exit=%s; %s\n' "$1" "$2" "$3" "$4" "$5" >&2
}

# Return success only when the old service has been verified. The updater still
# exits with the original error; recovery must never turn a failed update green.
preview_recover_failure() {
  local result=$1 phase=$2 revision=$3 material=$4 checkout=$5 backup=$6 old_commit=$7 old_marker=$8 promoted=$9
  if [[ $promoted = 1 ]]; then
    if (preview_rollback "$checkout" "$backup" "$old_commit" "$old_marker"); then
      preview_log_failure "$phase" "$revision" "$material" "$result" "restored last-good $old_commit; HTTP 200 verified"
      return 0
    fi
    preview_log_failure "$phase" "$revision" "$material" "$result" "CRITICAL: recovery failed; snapshot retained at $backup"
  else
    if preview_health "${preview_health_url:-http://127.0.0.1:4301/}" "$old_marker" 3; then
      preview_log_failure "$phase" "$revision" "$material" "$result" 'candidate was never promoted; last-good preview still answers 200'
      return 0
    fi
    preview_log_failure "$phase" "$revision" "$material" "$result" 'CRITICAL: prior service is no longer healthy; candidate was never promoted'
  fi
  return 1
}
