import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, renameSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

const repoRoot = join(import.meta.dir, '..');

export type DeployFixture = {
  root: string;
  dir: string;
  bin: string;
  stubLog: string;
  site: string;
  /** Site HEAD before a run. Behind origin/main, so a reset is visible. */
  siteLocal: string;
  siteOrigin: string;
  pm2Home: string;
  runtime: string;
  pm2: string;
  socket: ReturnType<typeof Bun.listen>;
};

function git(cwd: string, args: string[]): string {
  const result = spawnSync('git', ['-c', 'commit.gpgsign=false', '-c', 'user.name=Deploy Test', '-c', 'user.email=deploy-test@example.com', ...args], {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Deploy Test',
      GIT_AUTHOR_EMAIL: 'deploy-test@example.com',
      GIT_COMMITTER_NAME: 'Deploy Test',
      GIT_COMMITTER_EMAIL: 'deploy-test@example.com',
      GIT_TERMINAL_PROMPT: '0',
    },
  });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(' ')} (${cwd}) failed:\n${result.stderr || result.stdout}`);
  }
  return (result.stdout ?? '').trim();
}

export function revision(repo: string): string {
  return git(repo, ['rev-parse', 'HEAD']);
}

/** A real candidate manifest, fetched by the installed guard's version probe. */
export function pinMaterial(fixture: DeployFixture, version: string): string {
  const seed = join(fixture.root, 'seed-site');
  writeFileSync(join(seed, 'package.json'), JSON.stringify({ dependencies: { material: version } }));
  git(seed, ['add', '-A']);
  git(seed, ['commit', '-q', '-m', `pin material ${version}`]);
  git(seed, ['push', '-q', 'origin', 'HEAD:refs/heads/main']);
  return revision(seed);
}

export const webhookFiles = ['scripts/deploy-stable-guard.sh', 'scripts/stable-deploy-hold.sh', 'scripts/webhook-hourly-check.sh', 'scripts/webhook-listener.ts', 'src/server/webhook-listener.ts', 'ecosystem.webhook.config.cjs'];

/** An installed guard and an old live deploy script which knows nothing about holds. */
export function installGuardFixture(fixture: DeployFixture): string {
  const installed = join(fixture.dir, 'md3io-webhook/current');
  for (const file of webhookFiles) {
    const text = readFileSync(join(repoRoot, file), 'utf8')
      .replaceAll('/home/floor/md3io-webhook/current', installed)
      .replaceAll('/home/floor/md3.io-next', join(fixture.dir, 'md3.io-next'))
      .replaceAll('origin=https://github.com/floor/md3.io.git', `origin='${join(fixture.root, 'md3.io.git')}'`);
    for (const root of [installed, fixture.site]) {
      mkdirSync(join(root, file, '..'), { recursive: true });
      writeFileSync(join(root, file), text);
    }
  }
  writeFileSync(join(fixture.site, 'scripts/deploy-stable.sh'), `#!/bin/bash
set -euo pipefail
printf 'prebuild %s\\n' "$1" >> "$DEPLOY_STUB_LOG"
[[ "\${GUARD_FAIL_PREBUILD:-}" != 1 ]] || exit 1
if [[ "\${GUARD_SKIP_DEPLOY:-}" = 1 ]]; then exit 0; fi
printf 'switch %s\\n' "$1" >> "$DEPLOY_STUB_LOG"
[[ "\${GUARD_FAIL_ACTIVATION:-}" != 1 ]] || exit 1
if [[ -n "\${GUARD_EXPECT_HOLD:-}" ]]; then cmp "$DEPLOY_DIR/.md3io-stable-deploy.hold" "$GUARD_EXPECT_HOLD"; fi
git -C "$DEPLOY_DIR/md3.io" fetch -q origin "$1"
git -C "$DEPLOY_DIR/md3.io" reset -q --hard "$1"
if [[ "\${GUARD_EDIT_HOLD:-}" = 1 ]]; then printf 'new operator decision\\n' > "$DEPLOY_DIR/.md3io-stable-deploy.hold"; fi
printf '%s' "$1" > "$DEPLOY_DIR/deployed"
`);
  writeFileSync(join(fixture.bin, 'flock'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  return installed;
}

export function runGuard(fixture: DeployFixture, entry: 'hourly' | 'webhook' | 'direct', sha = fixture.siteOrigin, options: Record<string, string> = {}): RemoteRun {
  const installed = join(fixture.dir, 'md3io-webhook/current');
  const script = entry === 'direct' ? join(fixture.site, 'scripts/deploy-stable.sh') : join(installed, 'scripts', entry === 'hourly' ? 'webhook-hourly-check.sh' : 'deploy-stable-guard.sh');
  const run = spawnSync('bash', [script, ...(entry !== 'hourly' ? [sha] : [])], {
    // Neither the listener nor the hourly runner may depend on the live cwd.
    cwd: fixture.root,
    encoding: 'utf8', timeout: 15000,
    env: { ...remoteEnv(fixture, { exerciseRelease: true }), DEPLOY_DIR: fixture.dir, ...options },
  });
  return { status: run.status, stdout: run.stdout ?? '', stderr: run.stderr ?? '' };
}

export function readStubLog(fixture: DeployFixture): string {
  return readFileSync(fixture.stubLog, 'utf8');
}

export function createDeployFixture(): DeployFixture {
  const fixtures = join(repoRoot, 'analysis', 'deploy');
  mkdirSync(fixtures, { recursive: true });
  const root = mkdtempSync(join(fixtures, 'run-'));
  const siteBare = join(root, 'md3.io.git');
  git(root, ['init', '--bare', '-q', siteBare]);

  const siteSeed = join(root, 'seed-site');
  git(root, ['init', '-q', '-b', 'main', siteSeed]);
  writeFileSync(join(siteSeed, 'README'), 'site-a\n');
  git(siteSeed, ['add', 'README']);
  git(siteSeed, ['commit', '-q', '-m', 'site local']);
  const siteLocal = git(siteSeed, ['rev-parse', 'HEAD']);
  writeFileSync(join(siteSeed, 'README'), 'site-b\n');
  git(siteSeed, ['commit', '-q', '-am', 'site origin']);
  const siteOrigin = git(siteSeed, ['rev-parse', 'HEAD']);
  git(siteSeed, ['remote', 'add', 'origin', siteBare]);
  git(siteSeed, ['push', '-q', 'origin', 'HEAD:refs/heads/main']);

  const dir = join(root, 'home');
  const site = join(dir, 'md3.io');
  mkdirSync(dir);
  git(root, ['clone', '-q', siteBare, site]);
  git(site, ['reset', '-q', '--hard', siteLocal]);

  const bin = join(root, 'bin');
  mkdirSync(bin);
  const pm2Home = join(root, '.pm2');
  mkdirSync(pm2Home);
  writeFileSync(join(pm2Home, 'pm2.pid'), String(process.pid));
  const socket = Bun.listen({ unix: join(pm2Home, 'rpc.sock'), socket: { data() {} } });
  const runtime = join(bin, 'bun');
  const pm2 = join(bin, 'pm2');
  writeFileSync(
    runtime,
    `#!/bin/sh
printf 'bun %s\\n' "$*" >> "$DEPLOY_STUB_LOG"
if [ "$1" = --bun ]; then
  shift
  export DEPLOY_STUB_PM2_RUNTIME=bun
  exec "$@"
fi
if [ "$1" = run ] && [ "$2" = build ] && [ -n "\${DEPLOY_EXPECT_HOLD:-}" ]; then cmp "$DEPLOY_DIR/.md3io-stable-deploy.hold" "$DEPLOY_EXPECT_HOLD" || exit 95; fi
if [ "$1" = run ] && [ "$2" = build ]; then printf 'photos from %s\\n' "\${MD3_PHOTOS_FROM:-}" >> "$DEPLOY_STUB_LOG"; fi
if [ "\${DEPLOY_FAIL_BUILD:-}" = 1 ] && [ "$1" = run ] && [ "$2" = build ]; then exit 1; fi
if [ "\${DEPLOY_FIXTURE_RELEASE:-}" = 1 ] && [ "$1" = run ] && [ "$2" = build ]; then mkdir -p dist node_modules; fi
exit 0
`,
    { mode: 0o755 },
  );
  writeFileSync(
    pm2,
    `#!/bin/sh
printf 'pm2 %s\\n' "$*" >> "$DEPLOY_STUB_LOG"
printf 'pm2-home %s\\n' "\${PM2_HOME:-}" >> "$DEPLOY_STUB_LOG"
[ "\${DEPLOY_STUB_PM2_RUNTIME:-}" = bun ] || { echo 'PM2 must run through Bun --bun' >&2; exit 96; }
if [ "$1" = pid ]; then
  if [ "$DEPLOY_PM2_PID_AFTER_BUILD_SET" = 1 ] && grep -q '^bun run build$' "$DEPLOY_STUB_LOG"; then
    echo "$DEPLOY_PM2_PID_AFTER_BUILD"
  else
    echo "\${DEPLOY_PM2_PID-4242}"
  fi
  exit "\${DEPLOY_FAIL_PID:-0}"
fi
if [ "$1" = reload ]; then
  if [ -n "\${DEPLOY_EXPECT_HOLD:-}" ]; then cmp "$DEPLOY_DIR/.md3io-stable-deploy.hold" "$DEPLOY_EXPECT_HOLD" || exit 95; fi
  if [ "\${DEPLOY_EDIT_HOLD:-}" = 1 ]; then printf 'new operator decision\\n' > "$DEPLOY_DIR/.md3io-stable-deploy.hold"; fi
  if [ "\${DEPLOY_CHANGE_DAEMON:-0}" = 1 ]; then printf '%s' "$DEPLOY_REPLACEMENT_PID" > "$PM2_HOME/pm2.pid"; fi
  exit "\${DEPLOY_FAIL_RELOAD:-0}"
fi
exit 99
`,
    { mode: 0o755 },
  );
  writeFileSync(join(bin, 'curl'), `#!/bin/sh
if [ -n "\${DEPLOY_EXPECT_HOLD:-}" ] && [ "\${DEPLOY_EDIT_HOLD:-}" != 1 ]; then cmp "$DEPLOY_DIR/.md3io-stable-deploy.hold" "$DEPLOY_EXPECT_HOLD" || exit 95; fi
if [ -n "\${DEPLOY_BAD_RELEASE:-}" ] && [ "$(git -C "$DEPLOY_FIXTURE_LIVE" rev-parse HEAD)" = "$DEPLOY_BAD_RELEASE" ]; then
  echo 503
else
  echo 200
fi
`, { mode: 0o755 });
  writeFileSync(join(bin, 'ssh'), '#!/bin/sh\necho SSH_INVOKED >&2\nexit 97\n', { mode: 0o755 });
  writeFileSync(join(bin, 'seq'), '#!/bin/sh\nif [ "$DEPLOY_FAIL_SEQ" = 1 ]; then exit 1; fi\nexec "$DEPLOY_REAL_SEQ" "$@"\n', { mode: 0o755 });
  writeFileSync(join(bin, 'systemctl'), `#!/bin/sh
printf 'systemctl %s\\n' "$*" >> "$DEPLOY_STUB_LOG"
if [ "\${DEPLOY_FAIL_UNIT:-0}" = 1 ]; then exit 1; fi
state="\${DEPLOY_UNIT_STATE:-active}"
if [ "\${DEPLOY_LOSE_DAEMON:-0}" = 1 ] && grep -q '^bun run build$' "$DEPLOY_STUB_LOG"; then state=inactive; fi
echo "ActiveState=$state"
pid="\${DEPLOY_UNIT_PID}"
if [ "\${DEPLOY_CHANGE_DAEMON:-0}" = 1 ] && grep -q '^pm2 reload ' "$DEPLOY_STUB_LOG"; then pid="$DEPLOY_REPLACEMENT_PID"; fi
if [ "$DEPLOY_CHANGE_DAEMON_BEFORE_RECHECK" = 1 ] && grep -q '^bun run build$' "$DEPLOY_STUB_LOG"; then
  pid="$DEPLOY_REPLACEMENT_PID"
  printf '%s' "$pid" > "$PM2_HOME/pm2.pid"
fi
echo "MainPID=$pid"
`, { mode: 0o755 });
  writeFileSync(join(bin, 'git'), '#!/bin/sh\nprintf \'git %s\\n\' "$*" >> "$DEPLOY_STUB_LOG"\nexec "$DEPLOY_REAL_GIT" "$@"\n', { mode: 0o755 });
  const stubLog = join(root, 'stub.log');
  writeFileSync(stubLog, '');

  return { root, dir, bin, stubLog, site, siteLocal, siteOrigin, pm2Home, runtime, pm2, socket };
}

export function trashFixture(fixture: DeployFixture): void {
  fixture.socket.stop(true);
  spawnSync('trash', [fixture.root]);
}

export type RemoteRun = { status: number | null; stdout: string; stderr: string };

/**
 * Dry-runs deploy.sh (so ssh is never opened), then runs that remote text with
 * bash. bun, pm2, curl, and ssh are the stubs in the fixture.
 */
export type DeployOptions = {
  failBuild?: boolean; pm2Pid?: string | number; failPid?: boolean; failReload?: boolean;
  unitState?: string; failUnit?: boolean; unitPid?: number; changeDaemon?: boolean;
  missingRuntime?: boolean; missingPM2?: boolean; loseDaemon?: boolean;
  pm2PidAfterBuild?: string | number; missingCheckout?: boolean; failSeq?: boolean;
  changeDaemonBeforeRecheck?: boolean;
  args?: string[]; site?: 'next'; nextRelease?: string; /** Shell run while the preview's lock is awaited. */ whileLocked?: string; exerciseRelease?: boolean; badRelease?: string;
  /** TERM right after the rollback link is made, or after PREVIOUS is written. */
  signalAfter?: 'link' | 'previous';
  /** Emit the prepared remote script for invocation by a real installed guard. */
  scriptFile?: string;
  sourceRef?: string;
};
export function runRemote(fixture: DeployFixture, options: DeployOptions = {}): RemoteRun {
  const path = `${fixture.bin}:${process.env.PATH ?? ''}`;
  const dryEnv: Record<string, string | undefined> = {
    ...process.env,
    DRY_RUN: '1',
    DEPLOY_SITE: options.site ?? 'stable',
    DEPLOY_NEXT_RELEASE: options.nextRelease,
    DEPLOY_DIR: options.missingCheckout ? join(fixture.root, 'missing') : fixture.dir,
    PATH: path,
    GIT_TERMINAL_PROMPT: '0',
  };
  delete dryEnv.DEPLOY_HOST;
  let deployScript = join(repoRoot, 'scripts/deploy.sh');
  if (options.sourceRef) {
    const source = join(fixture.root, 'old-tooling');
    mkdirSync(source, { recursive: true });
    for (const file of ['deploy.sh', 'deploy-release.sh']) writeFileSync(join(source, file), git(repoRoot, ['show', `${options.sourceRef}:scripts/${file}`]) + '\n');
    deployScript = join(source, 'deploy.sh');
  }
  const dry = spawnSync('bash', [deployScript, ...(options.args ?? [])], { cwd: repoRoot, encoding: 'utf8', env: dryEnv, timeout: 15000 });
  const dryOut = dry.stdout ?? '';
  const dryErr = dry.stderr ?? '';
  if ((dry.status ?? 1) !== 0 || !dryOut.includes('\nset -euo pipefail\n')) {
    return { status: dry.status, stdout: dryOut, stderr: dryErr };
  }
  // Substitute machine-specific paths, including the old script's HOME prefix,
  // so regression checks against that script cannot escape the command stubs.
  // Leave control flow intact. Never contact a server.
  const remote = dryOut.slice(dryOut.indexOf('\nset -euo pipefail\n') + 1)
    .replaceAll('export PATH="$HOME/.bun/bin:$PATH"', '')
    .replaceAll('/home/admin/.bun/bin/bun', options.missingRuntime ? join(fixture.bin, 'absent-bun') : fixture.runtime)
    .replaceAll('/home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/pm2/bin/pm2', options.missingPM2 ? join(fixture.bin, 'absent-pm2') : fixture.pm2)
    .replaceAll('/home/admin/.pm2', fixture.pm2Home)
    .replace('origin=https://github.com/floor/md3.io.git', `origin='${join(fixture.root, 'md3.io.git')}'`)
    .replaceAll('flock -x 9', process.platform === 'linux' ? 'flock -x 9' : ': # flock is Linux-only')
    .replace('  flock -x 8\n  refuse_plain_next', all => options.whileLocked ? `  ${options.whileLocked}\n${all}` : all)
    .replaceAll('flock -x 8', process.platform === 'linux' ? 'flock -x 8' : ': # flock is Linux-only')
    .replaceAll('flock -x 7', process.platform === 'linux' ? 'flock -x 7' : ': # flock is Linux-only')
    .replace('live="$site_dir/$app"', `live="$site_dir/$app"
${options.exerciseRelease ? `# PM2 is simulated, so resolve release identity through the live path.
${process.platform !== 'linux' ? `# GNU mv's exact-target rename, for the release harness on macOS.
mv() {
  if [[ "$1" = -Tf || "$1" = -T ]]; then
    shift; [[ "$1" != -- ]] || shift
    python3 -c 'import os,sys; os.replace(sys.argv[1],sys.argv[2])' "$1" "$2"
  else command mv "$@"; fi
}
find() {
  python3 -c 'import os,sys; [print(str(e.stat().st_mtime) + " " + e.path) for e in os.scandir(sys.argv[1]) if e.is_dir(follow_symlinks=False)]' "$1"
}
` : ''}
readlink() {
  case "$1" in /proc/*/cwd) (cd "$live" && pwd -P) ;; *) command readlink "$@" ;; esac
}
sleep() { :; }
${options.signalAfter === 'link' ? 'ln() { command ln "$@" && case "${!#}" in "$releases"/[0-9a-f]*) kill -TERM "$BASHPID" ;; esac; }' : ''}
${options.signalAfter === 'previous' ? 'mv() { command mv "$@" && case "${!#}" in "$releases/PREVIOUS") kill -TERM "$BASHPID" ;; esac; }' : ''}
` : ''}`);
  if (options.scriptFile) {
    writeFileSync(options.scriptFile, remote.replace("sha='" + (options.args?.[1] ?? '') + "'", 'sha="$1"'));
    return { status: 0, stdout: '', stderr: '' };
  }
  const run = spawnSync('bash', ['-s'], {
    cwd: repoRoot,
    input: remote,
    encoding: 'utf8',
    timeout: 20000,
    env: remoteEnv(fixture, options),
  });
  return { status: run.status, stdout: run.stdout ?? '', stderr: run.stderr ?? '' };
}

function remoteEnv(fixture: DeployFixture, options: DeployOptions = {}) {
  const path = `${fixture.bin}:${process.env.PATH ?? ""}`;
  return {
      ...process.env,
      PATH: path,
      DEPLOY_STUB_LOG: fixture.stubLog,
      DEPLOY_FIXTURE_RELEASE: options.exerciseRelease ? '1' : '0',
      DEPLOY_FIXTURE_LIVE: fixture.site,
      DEPLOY_BAD_RELEASE: options.badRelease ?? '',
      DEPLOY_FAIL_BUILD: options.failBuild ? '1' : '0',
      DEPLOY_PM2_PID: String(options.pm2Pid ?? 4242),
      DEPLOY_STUB_PM2_RUNTIME: '',
      DEPLOY_PM2_PID_AFTER_BUILD_SET: options.pm2PidAfterBuild === undefined ? '0' : '1',
      DEPLOY_PM2_PID_AFTER_BUILD: String(options.pm2PidAfterBuild ?? ''),
      DEPLOY_FAIL_PID: options.failPid ? '1' : '0',
      DEPLOY_FAIL_RELOAD: options.failReload ? '1' : '0',
      DEPLOY_UNIT_STATE: options.unitState ?? 'active',
      DEPLOY_FAIL_UNIT: options.failUnit ? '1' : '0',
      DEPLOY_UNIT_PID: String(options.unitPid ?? process.pid),
      DEPLOY_CHANGE_DAEMON: options.changeDaemon ? '1' : '0',
      DEPLOY_CHANGE_DAEMON_BEFORE_RECHECK: options.changeDaemonBeforeRecheck ? '1' : '0',
      DEPLOY_REPLACEMENT_PID: String(process.ppid),
      DEPLOY_LOSE_DAEMON: options.loseDaemon ? '1' : '0',
      DEPLOY_REAL_GIT: Bun.which('git')!,
      DEPLOY_REAL_SEQ: Bun.which('seq')!,
      DEPLOY_FAIL_SEQ: options.failSeq ? '1' : '0',
      GIT_TERMINAL_PROMPT: '0',
      https_proxy: 'http://127.0.0.1:9',
      http_proxy: 'http://127.0.0.1:9',
      HTTPS_PROXY: 'http://127.0.0.1:9',
      HTTP_PROXY: 'http://127.0.0.1:9',
    };
}

/** Real prebuild/activation/recovery scripts behind the installed guard. The old
 * revision predates holds; the modern one runs its second check under fd 7. */
export function installLiveDeployFixture(fixture: DeployFixture, modern: boolean): void {
  installGuardFixture(fixture);
  const modes = modern ? ['automatic'] : ['prebuild', 'switch'];
  const commands: string[] = [];
  for (const mode of modes) {
    const file = join(fixture.root, `${mode}.sh`);
    const made = runRemote(fixture, { args: [mode, fixture.siteOrigin], exerciseRelease: true, scriptFile: file, sourceRef: modern ? undefined : 'c77f6ccb46e7894acaaeeee83c7974bd0a42109f' });
    if (made.status !== 0) throw new Error(made.stderr);
    commands.push(`bash '${file}' "$1"`);
  }
  writeFileSync(join(fixture.site, 'scripts/deploy-stable.sh'), '#!/bin/bash\nset -euo pipefail\n' + commands.join('\n') + '\n');
  // Every candidate carries the same tooling, so a healthy deployment's copy
  // comparison succeeds rather than hiding completion behind a stale warning.
  const seed = join(fixture.root, 'seed-site');
  for (const file of [...webhookFiles, 'scripts/deploy-stable.sh']) {
    mkdirSync(join(seed, file, '..'), { recursive: true });
    writeFileSync(join(seed, file), readFileSync(join(fixture.site, file)));
  }
  const releases = join(fixture.dir, 'md3.io-releases');
  mkdirSync(releases);
  const active = join(releases, fixture.siteLocal);
  renameSync(fixture.site, active);
  mkdirSync(join(active, 'dist')); mkdirSync(join(active, 'node_modules'));
  writeFileSync(join(releases, `.${fixture.siteLocal}.ready`), 'built\n');
  symlinkSync(active, fixture.site);
}
