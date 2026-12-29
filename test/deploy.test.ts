import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, renameSync, rmdirSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'bun:test';
import { createDeployFixture, installGuardFixture, installLiveDeployFixture, pinMaterial, readStubLog, revision, runGuard, runRemote, trashFixture, type DeployOptions } from './deploy-harness';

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

describe('stable rollback holds', () => {
  const holdOf = (dir: string) => join(dir, '.md3io-stable-deploy.hold');
  for (const entry of ['hourly', 'webhook', 'direct'] as const) {
    for (const modern of entry === 'direct' ? [true] : [false, true]) {
      test(`${entry}, ${modern ? 'new' : 'old'} release: preserve a satisfied hold through failures and retry`, () => {
        const fixture = createDeployFixture();
        try {
          installLiveDeployFixture(fixture, modern);
          const good = pinMaterial(fixture, '3.23.12');
          const hold = `rollback 2026-12-27T00:00:00Z; from ${fixture.siteOrigin}; keep this exact decision\nuntil material 3.23.12\n`;
          const expected = join(fixture.root, 'expected-hold');
          writeFileSync(expected, hold); writeFileSync(holdOf(fixture.dir), hold);
          const original = readlinkSync(fixture.site);
          const failedBuild = runGuard(fixture, entry, good, { DEPLOY_FAIL_BUILD: '1', DEPLOY_EXPECT_HOLD: expected });
          expect(failedBuild.status).not.toBe(0);
          expect(readlinkSync(fixture.site)).toBe(original);
          expect(revision(fixture.site)).toBe(fixture.siteLocal);
          expect(readFileSync(holdOf(fixture.dir), 'utf8')).toBe(hold);

          const failedActivation = runGuard(fixture, entry, good, { DEPLOY_BAD_RELEASE: good, DEPLOY_EXPECT_HOLD: expected });
          expect(failedActivation.status).not.toBe(0);
          expect(failedActivation.stderr).toContain(`Restoring ${fixture.siteLocal}`);
          expect(readlinkSync(fixture.site)).toBe(original);
          expect(revision(fixture.site)).toBe(fixture.siteLocal);
          expect(readFileSync(holdOf(fixture.dir), 'utf8')).toBe(hold);

          const lower = pinMaterial(fixture, '3.23.9');
          writeFileSync(fixture.stubLog, '');
          const held = runGuard(fixture, entry, lower);
          expect(held.status).toBe(0);
          expect(held.stdout).toStartWith('held: ');
          expect(readStubLog(fixture)).not.toContain('bun install');
          expect(readStubLog(fixture)).not.toContain('pm2 ');
          expect(readFileSync(holdOf(fixture.dir), 'utf8')).toBe(hold);
          expect(readlinkSync(fixture.site)).toBe(original);

          const next = pinMaterial(fixture, '3.23.13');
          // The runtime and health stubs compare the hold against this snapshot
          // during build, reload and both health URLs, before completion clears it.
          const success = runGuard(fixture, entry, next, { DEPLOY_EXPECT_HOLD: expected });
          expect(success.stderr).toBe('');
          expect(success.status).toBe(0);
          expect(revision(fixture.site)).toBe(next);
          expect(existsSync(holdOf(fixture.dir))).toBe(false);
        } finally { trashFixture(fixture); }
      }, 60_000);

      test(`${entry}, ${modern ? 'new' : 'old'} release: preserve an edited hold after successful activation`, () => {
        const fixture = createDeployFixture();
        try {
          installLiveDeployFixture(fixture, modern);
          const good = pinMaterial(fixture, '3.23.12');
          writeFileSync(holdOf(fixture.dir), 'until material 3.23.12\n');
          const result = runGuard(fixture, entry, good, { DEPLOY_EDIT_HOLD: '1' });
          expect(result.stderr).toBe('');
          expect(result.status).toBe(0);
          expect(revision(fixture.site)).toBe(good);
          expect(readFileSync(holdOf(fixture.dir), 'utf8')).toBe('new operator decision\n');
          if (modern) {
            // The candidate is already live: the direct automatic current check
            // and the guarded current check must also finish a satisfied hold.
            writeFileSync(holdOf(fixture.dir), 'until material 3.23.12\n');
            writeFileSync(fixture.stubLog, '');
            const current = runGuard(fixture, entry, good);
            expect(current.status).toBe(0);
            expect(existsSync(holdOf(fixture.dir))).toBe(false);
            expect(readStubLog(fixture)).not.toContain('bun install');
            expect(readStubLog(fixture)).not.toContain('pm2 reload');
          }
        } finally { trashFixture(fixture); }
      }, 20_000);
    }
  }

  test('a successful no-op without the candidate live cannot clear a satisfied hold', () => {
    const fixture = createDeployFixture();
    try {
      installGuardFixture(fixture);
      const good = pinMaterial(fixture, '3.23.12');
      const hold = 'until material 3.23.12\n';
      writeFileSync(holdOf(fixture.dir), hold);
      const result = runGuard(fixture, 'webhook', good, { GUARD_SKIP_DEPLOY: '1' });
      expect(result.status).toBe(0);
      expect(revision(fixture.site)).toBe(fixture.siteLocal);
      expect(readFileSync(holdOf(fixture.dir), 'utf8')).toBe(hold);
    } finally { trashFixture(fixture); }
  });

  for (const entry of ['hourly', 'webhook'] as const) {
    test(`${entry}: an older release cannot bypass an indefinite hold`, () => {
      const fixture = createDeployFixture();
      try {
        installGuardFixture(fixture);
        const preview = join(fixture.dir, 'md3.io-next/scripts');
        mkdirSync(preview, { recursive: true });
        writeFileSync(join(preview, 'preview-next.sh'), '#!/bin/sh\nprintf "preview pass\\n" >> "$DEPLOY_STUB_LOG"\n');
        writeFileSync(holdOf(fixture.dir), 'rollback for a bad release\n');
        // The live deploy script deliberately has no hold check; installed copies
        // differ too, but a hold must emit only its one line, successfully.
        writeFileSync(join(fixture.site, 'scripts/deploy-stable-guard.sh'), 'old release\n');
        const result = runGuard(fixture, entry);
        expect(result).toEqual({ status: 0, stdout: `held: rollback for a bad release; main ${fixture.siteOrigin} not deployed\n`, stderr: '' });
        expect(readStubLog(fixture)).not.toContain('prebuild ');
        expect(readStubLog(fixture)).not.toContain('switch ');
        expect(readStubLog(fixture).includes('preview pass')).toBe(entry === 'hourly');
        expect(revision(fixture.site)).toBe(fixture.siteLocal);
        expect(existsSync(join(fixture.dir, 'deployed'))).toBe(false);
      } finally { trashFixture(fixture); }
    });

    for (const version of ['3.23.9', '3.23.11', '3.23.12', '3.24.0', '4.0.0', '^3.23.12', '3.23.12-rc.1']) {
      test(`${entry}: until material 3.23.12 with pin ${version}`, () => {
        const fixture = createDeployFixture();
        try {
          installGuardFixture(fixture);
          const sha = pinMaterial(fixture, version), allowed = ['3.23.12', '3.24.0', '4.0.0'].includes(version);
          writeFileSync(holdOf(fixture.dir), 'until material 3.23.12\n');
          const result = runGuard(fixture, entry, sha);
          expect(result.status).toBe(0);
          expect(result.stderr).toBe('');
          expect(existsSync(holdOf(fixture.dir))).toBe(!allowed);
          if (allowed) {
            expect(readStubLog(fixture)).toContain(`prebuild ${sha}\nswitch ${sha}`);
            expect(result.stdout).toBe('');
          } else {
            expect(result.stdout).toBe(`held: until material 3.23.12; main ${sha} not deployed\n`);
            expect(readStubLog(fixture)).not.toContain('prebuild ');
          }
        } finally { trashFixture(fixture); }
      });
    }

    for (const problem of ['unreadable', 'malformed', 'directory', 'unknown candidate'] as const) {
      test(`${entry}: ${problem} holds safely`, () => {
        const fixture = createDeployFixture();
        try {
          installGuardFixture(fixture);
          if (problem === 'directory') mkdirSync(holdOf(fixture.dir));
          else {
            writeFileSync(holdOf(fixture.dir), problem === 'malformed' ? 'until material 3.23.12\nunrecognized extra line\n' : 'until material 3.23.12\n');
            if (problem === 'unreadable') chmodSync(holdOf(fixture.dir), 0);
          }
          const result = runGuard(fixture, entry);
          expect(result.status).toBe(0);
          expect(result.stdout.trim().split('\n')).toHaveLength(1);
          expect(result.stdout).toStartWith('held: ');
          expect(result.stderr).toBe('');
          expect(readStubLog(fixture)).not.toContain('prebuild ');
          expect(existsSync(holdOf(fixture.dir))).toBe(true);
        } finally { trashFixture(fixture); }
      });
    }

    test(`${entry}: a hold symlink is refused without touching its target`, () => {
      const fixture = createDeployFixture();
      try {
        installGuardFixture(fixture);
        const target = join(fixture.root, 'hold-target');
        writeFileSync(target, 'preserve\n');
        symlinkSync(target, holdOf(fixture.dir));
        const result = runGuard(fixture, entry);
        expect(result.status).toBe(1);
        expect(result.stderr).toContain('hold must not be a symlink');
        expect(readFileSync(target, 'utf8')).toBe('preserve\n');
        expect(readStubLog(fixture)).not.toContain('prebuild ');
      } finally { trashFixture(fixture); }
    });

    test(`${entry}: stale installation is reported after success and again on a current-release no-op`, () => {
      const fixture = createDeployFixture();
      try {
        installGuardFixture(fixture);
        writeFileSync(join(fixture.site, 'scripts/webhook-listener.ts'), 'updated listener\n');
        const deployed = runGuard(fixture, entry);
        expect(deployed.status).toBe(1);
        expect(deployed.stdout).toContain('webhook install out of date, run ');
        expect(readFileSync(join(fixture.dir, 'deployed'), 'utf8')).toBe(fixture.siteOrigin);
        // The next pass sees the same release; it must still signal stale files.
        writeFileSync(join(fixture.site, 'scripts/deploy-stable.sh'), '#!/bin/sh\nexit 0\n');
        writeFileSync(fixture.stubLog, '');
        const current = runGuard(fixture, entry);
        expect(current.status).toBe(1);
        expect(current.stdout).toContain('webhook install out of date, run ');
        expect(readStubLog(fixture)).not.toContain('prebuild ');
      } finally { trashFixture(fixture); }
    });
  }

  test('manual deploys refuse a hold and name release-hold; release-hold removes it', () => {
    const fixture = createDeployFixture();
    try {
      writeFileSync(holdOf(fixture.dir), 'until material 3.23.12\n');
      for (const args of [[], ['switch', fixture.siteOrigin]]) {
        const result = runRemote(fixture, { args });
        expect(result.status).toBe(1);
        expect(result.stderr).toContain('run deploy.sh release-hold first');
        expect(readStubLog(fixture)).not.toContain('bun install');
        expect(revision(fixture.site)).toBe(fixture.siteLocal);
      }
      const released = runRemote(fixture, { args: ['release-hold'] });
      expect(released.status).toBe(0);
      expect(existsSync(holdOf(fixture.dir))).toBe(false);
      const deploy = runRemote(fixture);
      expect(deploy.status).toBe(0);
      expect(revision(fixture.site)).toBe(fixture.siteOrigin);
    } finally { trashFixture(fixture); }
  }, 30_000);

  test('a held prebuild completes without moving the live link or changing the hold', () => {
    const fixture = createDeployFixture();
    try {
      const active = join(fixture.root, 'active');
      expect(spawnSync('mv', [fixture.site, active]).status).toBe(0);
      symlinkSync(active, fixture.site);
      const hold = 'until material 3.23.12\n';
      writeFileSync(holdOf(fixture.dir), hold);
      const result = runRemote(fixture, { args: ['prebuild', fixture.siteOrigin], exerciseRelease: true });
      expect(result.status).toBe(0);
      expect(result.stderr).toBe('');
      expect(result.stdout).toContain(`Pre-built: ${fixture.siteOrigin}`);
      expect(readlinkSync(fixture.site)).toBe(active);
      expect(revision(fixture.site)).toBe(fixture.siteLocal);
      expect(readFileSync(holdOf(fixture.dir), 'utf8')).toBe(hold);
      expect(readStubLog(fixture)).not.toContain('pm2 ');
    } finally { trashFixture(fixture); }
  });

  test('a stale webhook SHA cannot clear a hold for a different main tip', () => {
    const fixture = createDeployFixture();
    try {
      installGuardFixture(fixture);
      const stale = pinMaterial(fixture, '3.23.12');
      pinMaterial(fixture, '3.23.9');
      writeFileSync(holdOf(fixture.dir), 'until material 3.23.12\n');
      const result = runGuard(fixture, 'webhook', stale);
      expect(result.status).toBe(0);
      expect(result.stdout).toStartWith('held: ');
      expect(existsSync(holdOf(fixture.dir))).toBe(true);
      expect(readStubLog(fixture)).not.toContain('prebuild ');
    } finally { trashFixture(fixture); }
  });

  test('release-hold refuses a symlink without deleting it or changing its target', () => {
    const fixture = createDeployFixture();
    try {
      const target = join(fixture.root, 'hold-target');
      writeFileSync(target, 'preserve\n');
      symlinkSync(target, holdOf(fixture.dir));
      const result = runRemote(fixture, { args: ['release-hold'] });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('hold must not be a symlink');
      expect(lstatSync(holdOf(fixture.dir)).isSymbolicLink()).toBe(true);
      expect(readFileSync(target, 'utf8')).toBe('preserve\n');
    } finally { trashFixture(fixture); }
  });

  test('rollback records time, release left and reason before activation, surviving an old release', () => {
    const fixture = createDeployFixture();
    try {
      const releases = join(fixture.dir, 'md3.io-releases');
      mkdirSync(releases);
      const old = join(releases, fixture.siteLocal), active = join(releases, fixture.siteOrigin);
      for (const sha of [fixture.siteLocal, fixture.siteOrigin]) {
        const release = join(releases, sha);
        expect(spawnSync('git', ['clone', '-q', fixture.site, release]).status).toBe(0);
        expect(spawnSync('git', ['-C', release, 'reset', '-q', '--hard', sha]).status).toBe(0);
        mkdirSync(join(release, 'dist')); mkdirSync(join(release, 'node_modules'));
        writeFileSync(join(releases, `.${sha}.ready`), 'built\n');
      }
      // Move the bootstrap checkout aside; activation below exercises the regular
      // symlink switch on every platform, without Linux's first-switch exchange.
      expect(spawnSync('mv', [fixture.site, join(fixture.root, 'bootstrap')]).status).toBe(0);
      symlinkSync(active, fixture.site);
      writeFileSync(join(releases, 'PREVIOUS'), `${fixture.siteLocal}\n`);
      const reason = `bad cards; don't deploy $(touch ${join(fixture.root, 'injected')})`;
      const result = runRemote(fixture, { args: ['rollback', reason, '--until-material', '3.23.12'], exerciseRelease: true });
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
      expect(readlinkSync(fixture.site)).toBe(old);
      const hold = readFileSync(holdOf(fixture.dir), 'utf8');
      expect(hold).toMatch(/^rollback \d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ; from [0-9a-f]{40}; /);
      expect(hold).toContain(`from ${fixture.siteOrigin}; ${reason}\nuntil material 3.23.12\n`);
      expect(existsSync(join(fixture.root, 'injected'))).toBe(false);
      // Install an outside guard after rollback; the old live tree has no new code.
      installGuardFixture(fixture);
      const held = runGuard(fixture, 'webhook');
      expect(held.status).toBe(0);
      expect(held.stdout).toStartWith(`held: ${hold.split('\n')[0]}`);
    } finally { trashFixture(fixture); }
  }, 20_000);

  test('next ignores the stable hold and still follows its existing release path', () => {
    const fixture = createDeployFixture();
    try {
      writeFileSync(holdOf(fixture.dir), 'stable is held\n');
      const result = runRemote(fixture, { args: ['prebuild', fixture.siteOrigin], site: 'next', exerciseRelease: true });
      expect(result.status).toBe(0);
      expect(result.stdout).toContain(`Pre-built: ${fixture.siteOrigin}`);
      expect(readFileSync(holdOf(fixture.dir), 'utf8')).toBe('stable is held\n');
    } finally { trashFixture(fixture); }
  });

  test('one-command installation is independent of cwd and replaces the outside pointer', () => {
    const fixture = createDeployFixture();
    try {
      const script = join(import.meta.dir, '../scripts/install-webhook.sh');
      const run = () => spawnSync('bash', [script], { cwd: fixture.root, encoding: 'utf8', env: { ...process.env, DEPLOY_DIR: fixture.dir } });
      expect(run().status).toBe(0);
      const current = join(fixture.dir, 'md3io-webhook/current'), before = readlinkSync(current);
      expect(readFileSync(join(current, 'scripts/deploy-stable-guard.sh'), 'utf8')).toBe(readFileSync(join(import.meta.dir, '../scripts/deploy-stable-guard.sh'), 'utf8'));
      expect(run().status).toBe(0);
      expect(readlinkSync(current)).not.toBe(before);
      expect(existsSync(before)).toBe(true);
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

  test('next as a plain checkout belongs to its updater: every mode is refused, unless asked for by name', () => {
    const fixture = createDeployFixture();
    try {
      const live = join(fixture.dir, 'md3.io-next'), releases = join(fixture.dir, 'md3.io-next-releases');
      cpSync(fixture.site, live, { recursive: true });
      const before = readdirSync(fixture.dir).sort(), head = revision(live);
      const next = (args: string[], nextRelease?: string) => runRemote(fixture, { args, site: 'next', nextRelease, exerciseRelease: true });
      for (const args of [['prebuild', fixture.siteOrigin], ['switch', fixture.siteOrigin], ['automatic', fixture.siteOrigin], ['rollback'], []]) {
        const refused = next(args);
        expect(refused.status).toBe(1);
        expect(refused.stderr).toContain('next.md3.io is a plain checkout');
        expect(refused.stderr).toContain('DEPLOY_NEXT_RELEASE=1');
      }
      // Nothing was built, locked, reloaded or written.
      expect(readdirSync(fixture.dir).sort()).toEqual(before);
      expect(revision(live)).toBe(head);
      expect(readStubLog(fixture)).not.toMatch(/bun run build|bun install|pm2 /);
      // Only the exact word counts.
      const wrong = next(['prebuild', fixture.siteOrigin], 'yes');
      expect(wrong.status).toBe(1);
      expect(wrong.stderr).toContain('DEPLOY_NEXT_RELEASE must be 1');
      expect(existsSync(releases)).toBe(false);
      const named = next(['prebuild', fixture.siteOrigin], '1');
      expect(named.stderr).toBe('');
      expect(named.stdout).toContain(`Pre-built: ${fixture.siteOrigin}`);
      expect(lstatSync(live).isSymbolicLink()).toBe(false);
      // Once it is a managed release, deploys need no extra word.
      renameSync(live, join(fixture.root, 'old-preview'));
      symlinkSync(join(releases, fixture.siteOrigin), live);
      expect(next(['prebuild', fixture.siteOrigin]).stdout).toContain('Already pre-built');
    } finally { trashFixture(fixture); }
  }, 30_000);

  // The rename that exchanges two paths is Linux's.
  test.skipIf(process.platform !== 'linux')('a managed preview returns to its updater, and the release it ran from stays whole', () => {
    const fixture = createDeployFixture();
    try {
      const live = join(fixture.dir, 'md3.io-next'), releases = join(fixture.dir, 'md3.io-next-releases');
      const release = join(releases, fixture.siteLocal), marker = join(releases, `.${fixture.siteLocal}.ready`);
      cpSync(fixture.site, release, { recursive: true });
      for (const path of ['dist', 'node_modules']) mkdirSync(join(release, path));
      writeFileSync(join(release, 'dist/asset'), 'served\n');
      symlinkSync(release, live);
      const back = () => runRemote(fixture, { args: ['to-updater'], site: 'next' });
      // Not a release this script made: refused, and the link stays.
      const unknown = back();
      expect(unknown.status).toBe(1);
      expect(unknown.stderr).toContain('not a known release');
      expect(readlinkSync(live)).toBe(release);

      writeFileSync(marker, 'built\n');
      const done = back();
      expect(done.stderr).toBe('');
      expect(done.status).toBe(0);
      expect(lstatSync(live).isDirectory()).toBe(true);
      for (const path of [live, release]) {
        expect(revision(path)).toBe(fixture.siteLocal);
        expect(readFileSync(join(path, 'dist/asset'), 'utf8')).toBe('served\n');
      }
      expect(readdirSync(releases).filter(name => name.startsWith('.plain'))).toEqual([]);
      expect(readStubLog(fixture)).not.toContain('pm2 ');
      expect(back().stdout).toContain('a plain checkout already');
      expect(runRemote(fixture, { args: ['switch', fixture.siteLocal], site: 'next' }).stderr).toContain('next.md3.io is a plain checkout');
    } finally { trashFixture(fixture); }
  }, 30_000);

  test('a switch that waited for the lock looks at the preview again', () => {
    const fixture = createDeployFixture();
    try {
      const live = join(fixture.dir, 'md3.io-next'), release = join(fixture.dir, 'md3.io-next-releases', fixture.siteOrigin);
      mkdirSync(release, { recursive: true });
      symlinkSync(release, live);
      // While it waits, the preview becomes a plain checkout.
      for (const args of [['prebuild', fixture.siteOrigin], ['switch', fixture.siteOrigin]]) {
        const refused = runRemote(fixture, { args, site: 'next', whileLocked: `rm "$live"; mkdir "$live"` });
        expect(refused.status).toBe(1);
        expect(refused.stderr).toContain('next.md3.io is a plain checkout');
        rmdirSync(live);
        symlinkSync(release, live);
      }
      expect(readStubLog(fixture)).not.toMatch(/bun run build|pm2 /);
    } finally { trashFixture(fixture); }
  }, 30_000);

  test('what is meant for next leaves md3.io alone', () => {
    const run = (site: string, args: string[], release?: string) => spawnSync('bash', ['scripts/deploy.sh', ...args], { encoding: 'utf8', env: { ...process.env, DRY_RUN: '1', DEPLOY_SITE: site, DEPLOY_NEXT_RELEASE: release } });
    const sha = 'a'.repeat(40);
    for (const release of [undefined, '1', 'yes', "'; echo x; '"]) {
      const stable = run('stable', ['switch', sha], release);
      expect(stable.status).toBe(0);
      expect(stable.stdout).toContain("\nnext_release=''\n");
    }
    expect(run('next', ['switch', sha], '1').stdout).toContain("\nnext_release='1'\n");
    expect(run('next', ['switch', sha], "'; echo x; '").status).toBe(1);
    expect(run('stable', ['to-updater']).status).toBe(1);
  }, 30_000);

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
      // The build may take the live site's encoded photos over.
      expect(readStubLog(fixture)).toContain(`photos from ${join(fixture.site, 'dist')}\n`);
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
