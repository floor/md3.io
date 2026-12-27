# Included in deploy.sh's remote script. Call only while holding the stable deploy lock.
stable_hold_path="$site_dir/.md3io-stable-deploy.hold"

check_stable_hold() {
  # 0 is free; 10 is held; 20 is satisfied by this SHA (stdout is the exact
  # hold's base64 snapshot). Checking never removes or rewrites a hold.
  # A candidate's manifest is read in a disposable Git probe, never pre-built or activated.
  python3 - "$stable_hold_path" "$1" "$2" "$origin" <<'PYTHON'
import base64, json, os, re, stat, subprocess, sys, tempfile
path, sha, mode, origin = sys.argv[1:]
try:
    info = os.lstat(path)
except FileNotFoundError:
    sys.exit(0)
except OSError:
    print(f"held: unreadable hold; main {sha} not deployed")
    sys.exit(10)
if stat.S_ISLNK(info.st_mode):
    print('Refusing deploy: stable deploy hold must not be a symlink.', file=sys.stderr)
    sys.exit(1)
first = 'unreadable hold'
lines = []
try:
    if not stat.S_ISREG(info.st_mode) or not info.st_mode & 0o444 or info.st_size > 16384:
        raise ValueError('not a readable regular hold file')
    with open(path, 'rb') as source:
        content = source.read(16385)
    text = content.decode('utf8')
    if len(content) > 16384 or any(ord(c) < 32 and c != '\n' for c in text):
        raise ValueError('invalid hold text')
    lines = text.splitlines()
    first = lines[0] if lines and lines[0] else 'unrecognized hold'
except (OSError, ValueError, UnicodeError):
    pass
if mode != 'automatic':
    print(f'Refusing deploy: stable deployment is held ({first}); run deploy.sh release-hold first.', file=sys.stderr)
    sys.exit(10)
version = r'(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)'
until = None
if len(lines) == 1:
    until = re.fullmatch('until material ' + version, lines[0])
elif len(lines) == 2 and re.fullmatch(r'rollback \S+; from [0-9a-f]{40}(; .+)?', lines[0]):
    until = re.fullmatch('until material ' + version, lines[1])
if until:
    try:
        tip = subprocess.check_output(['git', 'ls-remote', '--exit-code', origin, 'refs/heads/main'], stderr=subprocess.DEVNULL, timeout=60).decode().split()[0]
        if tip != sha:
            raise ValueError('candidate is no longer main')
        with tempfile.TemporaryDirectory(prefix='md3io-hold-') as probe:
            def git(*args):
                return subprocess.check_output(['git', '-C', probe, *args], stderr=subprocess.DEVNULL, timeout=60)
            git('init', '-q')
            git('fetch', '-q', '--depth=1', '--no-tags', origin, sha)
            manifest = json.loads(git('show', sha + ':package.json'))
        pinned = re.fullmatch(version, manifest['dependencies']['material'])
        if pinned and tuple(map(int, pinned.groups())) >= tuple(map(int, until.groups())):
            print(base64.b64encode(content).decode('ascii'))
            sys.exit(20)
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
        pass
print(f'held: {first}; main {sha} not deployed')
sys.exit(10)
PYTHON
}

# Only after a successful deployment, while fd 7 is still held. An automatic
# child's exit 0 can also mean "held", so verify the live SHA before clearing.
complete_stable_hold() {
  [[ -n "$2" ]] || return 0
  python3 - "$stable_hold_path" "$site_dir/md3.io" "$1" "$2" <<'PYTHON'
import base64, os, stat, subprocess, sys
path, live, sha, snapshot = sys.argv[1:]
try:
    current = subprocess.check_output(['git', '-C', live, 'rev-parse', '--verify', 'HEAD'], stderr=subprocess.DEVNULL).decode().strip()
except (OSError, subprocess.SubprocessError):
    sys.exit(10)
if current != sha:
    sys.exit(10)
try:
    expected = base64.b64decode(snapshot, validate=True)
    descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(descriptor, 'rb') as source:
        before = os.fstat(source.fileno())
        if not stat.S_ISREG(before.st_mode) or source.read(16385) != expected:
            sys.exit(0)
        after = os.lstat(path)
        if (before.st_dev, before.st_ino, before.st_mtime_ns, before.st_size) != (after.st_dev, after.st_ino, after.st_mtime_ns, after.st_size):
            sys.exit(0)
        os.unlink(path)
except OSError:
    # Missing, replaced, unreadable or edited: preserve the operator's decision.
    pass
PYTHON
}

write_stable_hold() {
  [[ ! -L "$stable_hold_path" ]] || fail 'stable deploy hold must not be a symlink.'
  [[ ! -e "$stable_hold_path" || -f "$stable_hold_path" ]] || fail 'stable deploy hold must be a regular file.'
  local left temporary
  left=$(git -C "$live" rev-parse --verify HEAD) || fail 'cannot resolve the release being left.'
  valid_sha "$left" || fail 'invalid live commit.'
  temporary=$(mktemp "$site_dir/.md3io-stable-deploy.hold.XXXXXX") || fail 'cannot create stable deploy hold.'
  if ! { printf 'rollback %s; from %s%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$left" "${hold_reason:+; $hold_reason}" > "$temporary"
    if [[ -n "$hold_until" ]]; then printf 'until material %s\n' "$hold_until" >> "$temporary"; fi
    mv -Tf -- "$temporary" "$stable_hold_path"
  }; then
    rm -f -- "$temporary"
    fail 'cannot record stable deploy hold; rollback was not attempted.'
  fi
}

release_stable_hold() {
  [[ ! -L "$stable_hold_path" ]] || fail 'stable deploy hold must not be a symlink.'
  [[ ! -e "$stable_hold_path" || -f "$stable_hold_path" ]] || fail 'stable deploy hold must be a regular file.'
  rm -f -- "$stable_hold_path" || fail 'cannot release stable deploy hold.'
  echo 'Stable deploy hold released.'
}
