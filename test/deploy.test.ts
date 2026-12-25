import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmdirSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'bun:test';
import { createDeployFixture, readStubLog, revision, runRemote, trashFixture, type DeployOptions } from './deploy-harness';

describe('deploy script', () => {
  const slow = (name: string, fn: () => void) => test(name, fn, 20_000);

  slow('dry run targets floor-vps, prints preflight before mutation, and never opens ssh', () => {
    const fixture = createDeployFixture();
    try {
    const result = spawnSync('bash', ['./scripts/deploy.sh'], {
      encoding: 'utf8', timeout: 15_000,
      env: { ...process.env, DRY_RUN: '1', DEPLOY_HOST: '', DEPLOY_DIR: '', PATH: `${fixture.bin}:${process.env.PATH}` },
    });
    expect(result.status).toBe(0);
    expect(result.stderr).not.toContain('SSH_INVOKED');
    const out = result.stdout;
    expect(out).toContain('host: admin@46.226.104.226');
    expect(out).toContain('directory: /home/floor');
    expect(out).toContain('/home/admin/.bun/bin/bun');
    expect(out).toContain('/home/admin/.local/share/fnm/node-versions/v18.17.1/installation/lib/node_modules/pm2/bin/pm2');
    expect(out).toContain('/home/admin/.pm2');
    expect(out.indexOf('pm2 pid md3.io')).toBeLessThan(out.indexOf('git fetch -q origin main'));
    expect(out.indexOf('git fetch -q origin main')).toBeLessThan(out.indexOf('git reset -q --hard origin/main'));
    expect(out.indexOf('install --frozen-lockfile')).toBeLessThan(out.indexOf('run build'));
    expect(out.indexOf('run build')).toBeLessThan(out.indexOf('pm2 reload md3.io'));
    expect(out).not.toMatch(/pm2 start|pm2 resurrect|pm2 restart/);
    } finally { trashFixture(fixture); }
  });

  slow('SSH receives exactly the dry-run script and the overridden host', () => {
    const fixture = createDeployFixture();
    try {
      const captured = join(fixture.root, 'ssh-input');
      writeFileSync(join(fixture.bin, 'ssh'), '#!/bin/sh\nprintf \'%s\\n\' "$*" > "$DEPLOY_SSH_ARGS"\ncat > "$DEPLOY_SSH_INPUT"\nexit 97\n', { mode: 0o755 });
      const env = { ...process.env, DRY_RUN: '', DEPLOY_HOST: 'deploy@example.test', DEPLOY_DIR: fixture.dir,
        PATH: `${fixture.bin}:${process.env.PATH}`, DEPLOY_SSH_ARGS: `${captured}.args`, DEPLOY_SSH_INPUT: captured };
      const dry = spawnSync('bash', ['./scripts/deploy.sh'], { encoding: 'utf8', env: { ...env, DRY_RUN: '1' } });
      expect(dry.status).toBe(0);
      expect(existsSync(captured)).toBe(false);
      const run = spawnSync('bash', ['./scripts/deploy.sh'], { encoding: 'utf8', env });
      expect(run.status).toBe(97);
      const remote = dry.stdout.slice(dry.stdout.indexOf('\nset -euo pipefail\n') + 1);
      expect(readFileSync(captured, 'utf8').trimEnd()).toBe(remote.trimEnd());
      expect(readFileSync(`${captured}.args`, 'utf8')).toBe('deploy@example.test bash -s\n');
      expect(readStubLog(fixture)).toBe('');
    } finally { trashFixture(fixture); }
  });

  slow('preserves host and directory overrides without opening ssh in dry run', () => {
    const result = spawnSync('bash', ['./scripts/deploy.sh'], {
      encoding: 'utf8', env: { ...process.env, DRY_RUN: '1', DEPLOY_HOST: 'deploy@example.test', DEPLOY_DIR: '/srv/sites' },
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('host: deploy@example.test');
    expect(result.stdout).toContain("cd '/srv/sites/md3.io'");
  });

  slow('rejects unsafe directory values before producing or executing a remote script', () => {
    for (const dir of ['relative', '/srv/../other', '/srv/sites\necho unsafe', '/srv/$(touch nope)']) {
      const result = spawnSync('bash', ['./scripts/deploy.sh'], { encoding: 'utf8', env: { ...process.env, DRY_RUN: '1', DEPLOY_DIR: dir } });
      expect(result.status).toBe(1);
      expect(result.stdout).not.toContain('set -euo pipefail');
      expect(result.stderr).toContain('Refusing to deploy: directory must be an absolute path');
    }
  });

  // These first eight cases must refuse before ANY PM2 command, including pid.
  const failures: [string, DeployOptions, string, ((fixture: ReturnType<typeof createDeployFixture>) => void)?][] = [
    ['unreadable unit', { failUnit: true }, 'cannot read pm2-admin.'],
    ['inactive unit', { unitState: 'inactive' }, 'pm2-admin is not active; check the unit, do not start PM2 by hand.'],
    ['missing MainPID', { unitPid: 0 }, 'pm2-admin has no MainPID.'],
    ['stale socket with live mismatched daemon pid', { unitPid: process.ppid }, 'pm2.pid does not match pm2-admin MainPID (possible stale socket).'],
    ['dead daemon pid', { unitPid: 2147483647 }, 'pm2-admin MainPID is not alive.', f => writeFileSync(join(f.pm2Home, 'pm2.pid'), '2147483647')],
    ['missing RPC socket', {}, 'PM2 RPC socket is missing.', f => f.socket.stop(true)],
    ['missing Bun runtime', { missingRuntime: true }, 'Bun runtime is not executable:'],
    ['missing PM2 executable', { missingPM2: true }, 'PM2 executable is missing:'],
    ['missing app', { pm2Pid: 0 }, 'md3.io is not a known running PM2 process; report it, do not start it.'],
    ['empty app pid', { pm2Pid: '' }, 'md3.io is not a known running PM2 process; report it, do not start it.'],
    ['invalid app pid', { pm2Pid: 'not-a-pid' }, 'md3.io is not a known running PM2 process; report it, do not start it.'],
    ['failed process lookup', { failPid: true }, 'cannot query md3.io in the systemd-owned PM2 daemon.'],
  ];
  for (const [index, [name, options, refusal, setup]] of failures.entries()) slow(`preflight: ${name} leaves git untouched and never reloads or starts`, () => {
    const fixture = createDeployFixture();
    try {
      setup?.(fixture);
      const result = runRemote(fixture, options);
      expect(result.status).not.toBe(0);
      expect(revision(fixture.site)).toBe(fixture.siteLocal);
      const log = readStubLog(fixture);
      expect(log).not.toContain('git ');
      expect(log).not.toContain('bun install');
      expect(log).not.toContain('pm2 reload');
      expect(log).not.toContain('pm2 start');
      expect(result.stderr).toContain(`Refusing deploy: ${refusal}`);
      if (index < 8) expect(log).not.toContain('pm2 ');
      expect(existsSync(join(fixture.dir, 'md3.io-releases'))).toBe(false);
    } finally { trashFixture(fixture); }
  });

  slow('fetches, resets, installs, builds and reloads exactly once through the verified daemon', () => {
    const fixture = createDeployFixture();
    try {
      const result = runRemote(fixture, { pm2Pid: '4242\n4243' });
      expect(result.status).toBe(0);
      expect(revision(fixture.site)).toBe(fixture.siteOrigin);
      expect(result.stdout).toContain('md3.io answers 200.');
      const log = readStubLog(fixture);
      expect(log).toContain('git fetch -q origin main\n');
      expect(log).toContain('git reset -q --hard origin/main\n');
      expect(log).toContain('bun install --frozen-lockfile\n');
      expect(log).toContain('bun run build\n');
      expect(log.match(/^pm2 reload md3.io$/gm)).toHaveLength(1);
      expect(log.match(/^pm2 /gm)).toHaveLength(3);
      expect(log.split('\n').filter(line => line === `pm2-home ${fixture.pm2Home}`)).toHaveLength(3);
      expect(log.split('\n').filter(line => line === `bun --bun ${fixture.pm2} pid md3.io`)).toHaveLength(2);
      expect(log).toContain(`bun --bun ${fixture.pm2} reload md3.io\n`);
      expect(log).not.toContain('pm2 start');
      expect(log.indexOf('pm2 pid md3.io')).toBeLessThan(log.indexOf('git fetch'));
      expect(log.lastIndexOf('pm2 pid md3.io')).toBeGreaterThan(log.indexOf('bun run build'));
      expect(log.lastIndexOf('pm2 pid md3.io')).toBeLessThan(log.indexOf('pm2 reload'));
      expect(log.lastIndexOf('systemctl')).toBeGreaterThan(log.indexOf('pm2 reload'));
    } finally { trashFixture(fixture); }
  });

  slow('missing checkout reports a specific refusal without touching git or reloading', () => {
    const fixture = createDeployFixture();
    try {
      const result = runRemote(fixture, { missingCheckout: true });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(`Refusing deploy: checkout is missing or inaccessible: ${fixture.root}/missing/md3.io`);
      expect(result.stderr).not.toContain('DEPLOY FAILED AFTER CHECKOUT UPDATE');
      expect(existsSync(join(fixture.root, 'missing'))).toBe(false);
      expect(readStubLog(fixture)).not.toContain('git ');
      expect(readStubLog(fixture)).not.toContain('pm2 reload');
      expect(revision(fixture.site)).toBe(fixture.siteLocal);
    } finally { trashFixture(fixture); }
  });

  for (const pid of [0, '', 'not-a-pid']) slow(`app pid becomes ${JSON.stringify(pid)} after build: refuse without reload`, () => {
    const fixture = createDeployFixture();
    try {
      const result = runRemote(fixture, { pm2Pid: 4242, pm2PidAfterBuild: pid });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain('Refusing deploy: md3.io is not a known running PM2 process');
      expect(result.stderr).toContain('DEPLOY FAILED AFTER CHECKOUT UPDATE');
      expect(result.stderr).toContain(`Previous commit: ${fixture.siteLocal}`);
      expect(result.stderr).toContain(`git -C '${fixture.site}' reset --hard '${fixture.siteLocal}'`);
      expect(revision(fixture.site)).toBe(fixture.siteOrigin);
      const log = readStubLog(fixture);
      expect(log.match(/^pm2 pid md3.io$/gm)).toHaveLength(2);
      expect(log).not.toContain('pm2 reload');
      expect(log).not.toContain('pm2 start');
    } finally { trashFixture(fixture); }
  });

  slow('empty health loop reports HTTP failure without an unbound code variable', () => {
    const fixture = createDeployFixture();
    try {
      const result = runRemote(fixture, { failSeq: true });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain('md3.io did not answer 200 on port 4300 (last: ).');
      expect(result.stderr).not.toContain('unbound variable');
      expect(result.stderr).toContain('DEPLOY FAILED AFTER CHECKOUT UPDATE');
    } finally { trashFixture(fixture); }
  });

  slow('moves a legacy material symlink aside before installing', () => {
    const fixture = createDeployFixture();
    try {
      const mtrlDir = join(fixture.site, 'node_modules', 'material');
      mkdirSync(mtrlDir, { recursive: true });
      const targetPkg = join(fixture.root, 'legacy-material-package.json');
      writeFileSync(targetPkg, '{"name":"material","version":"3.2.6"}\n');
      symlinkSync(targetPkg, join(mtrlDir, 'package.json'));
      expect(runRemote(fixture).status).toBe(0);
      expect(existsSync(mtrlDir)).toBe(false);
    } finally {
      for (const entry of readdirSync('/tmp')) if (entry.startsWith('md3io-material-link-')) spawnSync('trash', [join('/tmp', entry)]);
      trashFixture(fixture);
    }
  });

  for (const [name, options] of [
    ['failed build', { failBuild: true }],
    ['failed reload', { failReload: true }],
    ['daemon stopped before reload', { loseDaemon: true }],
    ['daemon changed before app recheck', { changeDaemonBeforeRecheck: true }],
    ['daemon changed after reload', { changeDaemon: true }],
  ] satisfies [string, DeployOptions][]) slow(`${name} reports the moved checkout and exact restoration command without rollback or start`, () => {
    const fixture = createDeployFixture();
    try {
      const result = runRemote(fixture, options);
      expect(result.status).not.toBe(0);
      expect(revision(fixture.site)).toBe(fixture.siteOrigin);
      expect(result.stderr).toContain('DEPLOY FAILED AFTER CHECKOUT UPDATE');
      expect(result.stderr).toContain(`Previous commit: ${fixture.siteLocal}`);
      expect(result.stderr).toContain(`git -C '${fixture.site}' reset --hard '${fixture.siteLocal}'`);
      expect(result.stderr).toContain('Check pm2-admin');
      const log = readStubLog(fixture);
      expect(log).not.toContain('pm2 start');
      expect(log.match(/^git reset /gm)).toHaveLength(1);
      expect(log.match(/^pm2 reload /gm) ?? []).toHaveLength(options.failBuild || options.loseDaemon || options.changeDaemonBeforeRecheck ? 0 : 1);
      if (options.changeDaemon || options.changeDaemonBeforeRecheck) expect(result.stderr).toContain('pm2-admin daemon changed during deploy');
      if (options.changeDaemonBeforeRecheck) expect(log.match(/^pm2 pid md3.io$/gm)).toHaveLength(1);
    } finally { trashFixture(fixture); }
  });
});

describe('pre-built deployments', () => {
  test('refuses the branch tip until it has been built', () => {
    const fixture = createDeployFixture();
    try {
      const result = runRemote(fixture, { args: ['switch', fixture.siteOrigin] });
      expect(result.status).toBe(3);
      expect(result.stderr).toContain('is not pre-built');
      expect(revision(fixture.site)).toBe(fixture.siteLocal);
      expect(readStubLog(fixture)).not.toContain('pm2 ');
    } finally { trashFixture(fixture); }
  });

  test('refuses to activate a pre-built release that is behind origin/main', () => {
    const fixture = createDeployFixture();
    try {
      const releases = join(fixture.dir, 'md3.io-releases');
      const release = join(releases, fixture.siteLocal);
      mkdirSync(releases);
      expect(spawnSync('git', ['clone', '-q', fixture.site, release]).status).toBe(0);
      mkdirSync(join(release, 'dist'));
      mkdirSync(join(release, 'node_modules'));
      writeFileSync(join(releases, `.${fixture.siteLocal}.ready`), 'built\n');
      const result = runRemote(fixture, { args: ['switch', fixture.siteLocal] });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('is not origin/main');
      expect(revision(fixture.site)).toBe(fixture.siteLocal);
      expect(readStubLog(fixture)).not.toContain('pm2 ');
    } finally { trashFixture(fixture); }
  });

  test('refuses to follow a preview lock symlink or change its target', () => {
    const fixture = createDeployFixture();
    try {
      const target = join(fixture.root, 'protected');
      writeFileSync(target, 'preserve this file\n');
      symlinkSync(target, join(fixture.dir, '.md3io-next-preview.lock'));
      const result = runRemote(fixture, { args: ['rollback'], site: 'next' });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('preview update lock must not be a symlink');
      expect(readFileSync(target, 'utf8')).toBe('preserve this file\n');
      expect(existsSync(join(fixture.dir, 'md3.io-next-releases'))).toBe(false);
      expect(readStubLog(fixture)).not.toContain('pm2 ');
    } finally { trashFixture(fixture); }
  });

  test.skipIf(process.platform !== 'linux')('builds next to the live clone, restores a failed switch, then switches and rolls back', () => {
    const fixture = createDeployFixture();
    try {
      const deploy = (args: string[], badRelease?: string) => runRemote(fixture, { args, exerciseRelease: true, badRelease });
      const releases = join(fixture.dir, 'md3.io-releases');
      mkdirSync(join(fixture.site, 'dist'));
      mkdirSync(join(fixture.site, 'node_modules'));
      const prebuild = deploy(['prebuild', fixture.siteOrigin]);
      expect(prebuild.stderr).toBe('');
      expect(prebuild.status).toBe(0);
      expect(readStubLog(fixture)).not.toContain('pm2 ');
      expect(revision(fixture.site)).toBe(fixture.siteLocal);
      const failed = deploy(['switch', fixture.siteOrigin], fixture.siteOrigin);
      expect(failed.status).toBe(1);
      expect(failed.stderr).toContain(`Restoring ${fixture.siteLocal}`);
      expect(revision(fixture.site)).toBe(fixture.siteLocal);
      expect(existsSync(join(releases, 'PREVIOUS'))).toBe(false);
      expect(existsSync(join(releases, `.${fixture.siteLocal}.ready`))).toBe(false);
      const older = ['a'.repeat(40), 'b'.repeat(40), 'c'.repeat(40)];
      expect(older).not.toContain(fixture.siteLocal);
      expect(older).not.toContain(fixture.siteOrigin);
      for (const [index, sha] of older.entries()) {
        const path = join(releases, sha);
        mkdirSync(path);
        writeFileSync(join(releases, `.${sha}.ready`), 'built\n');
        utimesSync(path, index + 1, index + 1);
      }
      const switched = deploy(['switch', fixture.siteOrigin]);
      expect(switched.stderr).toBe('');
      expect(switched.status).toBe(0);
      expect(readlinkSync(fixture.site)).toBe(join(releases, fixture.siteOrigin));
      expect(readFileSync(join(releases, 'PREVIOUS'), 'utf8').trim()).toBe(fixture.siteLocal);
      for (const sha of older.slice(0, -1)) {
        expect(existsSync(join(releases, sha))).toBe(false);
        expect(existsSync(join(releases, `.${sha}.ready`))).toBe(false);
      }
      for (const sha of [fixture.siteOrigin, fixture.siteLocal, older[2]!]) {
        expect(existsSync(join(releases, sha))).toBe(true);
        expect(existsSync(join(releases, `.${sha}.ready`))).toBe(true);
      }
      const rolledBack = deploy(['rollback']);
      expect(rolledBack.stderr).toBe('');
      expect(rolledBack.status).toBe(0);
      expect(readlinkSync(fixture.site)).toBe(join(releases, fixture.siteLocal));
      expect(readFileSync(join(releases, 'PREVIOUS'), 'utf8').trim()).toBe(fixture.siteOrigin);
    } finally { trashFixture(fixture); }
  }, 30_000);

  // 2026-12-25: the preview's live folder was still a plain checkout, and its commit had also been pre-built.
  test.skipIf(process.platform !== 'linux')('the first switch keeps the running checkout for the rollback, not the pre-built copy of its commit', () => {
    const fixture = createDeployFixture();
    try {
      const deploy = (args: string[], options: DeployOptions = {}) => runRemote(fixture, { args, exerciseRelease: true, ...options });
      const releases = join(fixture.dir, 'md3.io-releases');
      const old = join(releases, fixture.siteLocal);
      const marker = join(releases, `.${fixture.siteLocal}.ready`);
      // What runs differs from a clean build of its commit: other dependencies, another build, a local file.
      for (const path of ['dist', 'node_modules']) mkdirSync(join(fixture.site, path));
      const running = ['dist/running', 'node_modules/running', 'local-file'];
      for (const path of running) writeFileSync(join(fixture.site, path), 'running\n');
      const runs = (path: string) => running.every(file => existsSync(join(path, file)));
      const untouched = () => {
        expect(lstatSync(fixture.site).isSymbolicLink()).toBe(false);
        expect(runs(fixture.site)).toBe(true);
        expect(lstatSync(old).isDirectory()).toBe(true);
        expect(runs(old)).toBe(false);
        expect(readFileSync(marker, 'utf8')).toBe('built\n');
        expect(existsSync(join(releases, 'PREVIOUS'))).toBe(false);
      };
      expect(deploy(['prebuild', fixture.siteOrigin]).status).toBe(0);

      // A folder that is not a valid build is still refused, and left as it is.
      mkdirSync(old);
      const refused = deploy(['switch', fixture.siteOrigin]);
      expect(refused.status).toBe(1);
      expect(refused.stderr).toContain('not a valid build');
      expect(readdirSync(old)).toEqual([]);
      expect(runs(fixture.site)).toBe(true);
      rmdirSync(old);

      expect(deploy(['prebuild', fixture.siteLocal]).status).toBe(0);
      untouched();
      const failed = deploy(['switch', fixture.siteOrigin], { badRelease: fixture.siteOrigin });
      expect(failed.status).toBe(1);
      expect(failed.stderr).toContain(`Restoring ${fixture.siteLocal}`);
      untouched();
      expect(deploy(['switch', fixture.siteOrigin], { signalAfter: 'link' }).status).toBe(1);
      untouched();

      const switched = deploy(['switch', fixture.siteOrigin]);
      expect(switched.stderr).toBe('');
      expect(switched.status).toBe(0);
      expect(readlinkSync(fixture.site)).toBe(join(releases, fixture.siteOrigin));
      expect(readFileSync(join(releases, 'PREVIOUS'), 'utf8').trim()).toBe(fixture.siteLocal);
      expect(runs(old)).toBe(true);
      expect(readFileSync(marker, 'utf8')).toBe('previous\n');

      const again = deploy(['switch', fixture.siteOrigin]);
      expect(again.status).toBe(0);
      expect(again.stdout).toContain(`Already live: ${fixture.siteOrigin}`);
      expect(readFileSync(join(releases, 'PREVIOUS'), 'utf8').trim()).toBe(fixture.siteLocal);

      const rolledBack = deploy(['rollback']);
      expect(rolledBack.stderr).toBe('');
      expect(rolledBack.status).toBe(0);
      expect(readlinkSync(fixture.site)).toBe(old);
      expect(runs(fixture.site)).toBe(true);
    } finally { trashFixture(fixture); }
  }, 30_000);

  test.skipIf(process.platform !== 'linux')('a signal once PREVIOUS is written does not undo the switch', () => {
    const fixture = createDeployFixture();
    try {
      const deploy = (args: string[], options: DeployOptions = {}) => runRemote(fixture, { args, exerciseRelease: true, ...options });
      const releases = join(fixture.dir, 'md3.io-releases');
      for (const path of ['dist', 'node_modules']) mkdirSync(join(fixture.site, path));
      expect(deploy(['prebuild', fixture.siteOrigin]).status).toBe(0);
      const switched = deploy(['switch', fixture.siteOrigin], { signalAfter: 'previous' });
      expect(switched.stderr).toBe('');
      expect(switched.status).toBe(0);
      expect(readlinkSync(fixture.site)).toBe(join(releases, fixture.siteOrigin));
      expect(readFileSync(join(releases, 'PREVIOUS'), 'utf8').trim()).toBe(fixture.siteLocal);
    } finally { trashFixture(fixture); }
  }, 30_000);

  test.skipIf(process.platform !== 'linux')('a plain checkout already at the requested commit is already live, and nothing moves', () => {
    const fixture = createDeployFixture();
    try {
      const deploy = (args: string[], options: DeployOptions = {}) => runRemote(fixture, { args, exerciseRelease: true, ...options });
      const releases = join(fixture.dir, 'md3.io-releases');
      for (const path of ['dist', 'node_modules']) mkdirSync(join(fixture.site, path));
      expect(spawnSync('git', ['-C', fixture.site, 'reset', '-q', '--hard', fixture.siteOrigin]).status).toBe(0);
      expect(deploy(['prebuild', fixture.siteOrigin]).status).toBe(0);
      writeFileSync(join(releases, 'PREVIOUS'), `${fixture.siteLocal}\n`);
      const before = readdirSync(releases).sort();
      const same = deploy(['switch', fixture.siteOrigin]);
      expect(same.stderr).toBe('');
      expect(same.status).toBe(0);
      expect(same.stdout).toContain(`Already live: ${fixture.siteOrigin}`);
      const unhealthy = deploy(['switch', fixture.siteOrigin], { badRelease: fixture.siteOrigin });
      expect(unhealthy.status).toBe(1);
      expect(unhealthy.stderr).toContain('unhealthy');
      expect(lstatSync(fixture.site).isSymbolicLink()).toBe(false);
      expect(readdirSync(releases).sort()).toEqual(before);
      expect(readFileSync(join(releases, 'PREVIOUS'), 'utf8').trim()).toBe(fixture.siteLocal);
      expect(readStubLog(fixture)).not.toContain('pm2 reload');
    } finally { trashFixture(fixture); }
  }, 30_000);

  test('dry-run scripts select the requested app, ref, port, and mode', () => {
    const sha = 'a'.repeat(40);
    for (const [site, app, branch, port] of [['stable', 'md3.io', 'main', 4300], ['next', 'md3.io-next', 'next', 4301]]) {
      for (const args of [['prebuild', sha], ['switch', sha], ['rollback']]) {
        const env = { ...process.env, DRY_RUN: '1', DEPLOY_SITE: String(site), MATERIAL_TARBALL: '' };
        const dry = spawnSync('bash', ['scripts/deploy.sh', ...args], { encoding: 'utf8', env });
        expect(dry.status).toBe(0);
        const remote = dry.stdout.slice(dry.stdout.indexOf('\nset -euo pipefail\n') + 1);
        for (const setting of [`mode='${args[0]}'`, `app='${app}'`, `branch='${branch}'`, `port='${port}'`]) {
          expect(remote).toContain(setting);
        }
        expect(spawnSync('bash', ['-n'], { input: remote }).status).toBe(0);
      }
    }
  }, 20_000);
});
