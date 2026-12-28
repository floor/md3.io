import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fetchAddonsNext, readMaterialRecord, refreshMaterialRecord, requireOnAddonsNext } from '../scripts/material-next-ref';
import { addonsFailurePhase, previewDecision, previewSourceDecision, sourcePreviewVersion, writeAddonsFailure, writeSourceFailure } from '../src/server/preview-version';

const sha = 'a'.repeat(40), other = 'b'.repeat(40);
const next = '3.18.0-next.10', latest = '3.17.2';
const record = (version: string, commit = sha) => `${version}\n${commit}\n`;

describe('preview build inputs', () => {
  test('next moved, even though material did not', () => {
    expect(previewDecision(next, latest, other, record(next))).toMatchObject({ build: true, version: next, tag: 'next' });
  });
  test('material moved, even though next did not', () => {
    expect(previewDecision(next, latest, sha, record('3.18.0-next.9'))).toMatchObject({ build: true, version: next, tag: 'next' });
  });
  test('neither moved', () => {
    expect(previewDecision(next, latest, sha, record(next))).toMatchObject({ build: false, version: next, tag: 'next' });
  });
  test('after a release, next is not newer and latest is installed', () => {
    for (const taggedNext of ['3.17.2', '3.17.2-next.1', '3.16.0-next.1', '3.18.0']) {
      expect(previewDecision(taggedNext, latest, sha, record(next))).toMatchObject({ build: true, version: latest, tag: 'latest' });
      expect(previewDecision(taggedNext, latest, sha, record(latest))).toMatchObject({ build: false, version: latest, tag: 'latest' });
      expect(previewDecision(taggedNext, latest, other, record(latest)).build).toBe(true);
    }
  });
  test('a legacy one-line record or incomplete state is rebuilt once', () => {
    for (const state of ['', `${next}\n`, record(next) + 'extra\n']) expect(previewDecision(next, latest, sha, state).build).toBe(true);
  });
  test('invalid registry versions or remote SHAs are refused', () => {
    for (const bad of ['', '--help', next + '\nother']) {
      expect(() => previewDecision(bad, latest, sha)).toThrow('invalid material version');
      expect(() => previewDecision(next, bad, sha)).toThrow('invalid material version');
    }
    for (const bad of ['', 'abc123', sha + '\nother', '--help']) expect(() => previewDecision(next, latest, bad)).toThrow('invalid commit');
  });
});

test('source decision uses both full revisions and replaces the npm record once', () => {
  const running = record(sha, other);
  expect(previewSourceDecision(sha, other, running)).toBe(false);
  expect(previewSourceDecision(sha, other, running.trimEnd())).toBe(false);
  expect(previewSourceDecision(other, other, running)).toBe(true);
  expect(previewSourceDecision(sha, sha, running)).toBe(true);
  expect(previewSourceDecision(sha, other, record(next, other))).toBe(true);
  expect(previewSourceDecision(sha, other, running + 'extra\n')).toBe(true);
  expect(() => previewSourceDecision('--help', other, running)).toThrow('full lowercase');
  expect(sourcePreviewVersion('3.20.0', sha)).toBe('3.20.0+aaaaaaaa');
});

test('a changed material head is verified and recorded without rewriting an unchanged head', () => {
  const dir = mkdtempSync(join(tmpdir(), 'preview-poll-'));
  const clone = join(dir, 'material-next');
  const state = join(dir, '.material-sha');
  writeFileSync(state, `${sha}\n`);
  utimesSync(state, 1_000, 1_000);
  const old = readMaterialRecord(state)!;
  const verify = (directory: string, commit: string) => {
    expect(directory).toBe(clone);
    expect(commit).toBe(other);
    return commit;
  };
  const refuseFetch = () => { throw new Error('must not fetch'); };
  expect(refreshMaterialRecord(state, clone, sha, false, refuseFetch)).toEqual(old);
  expect(readMaterialRecord(state)).toEqual(old);
  expect(refreshMaterialRecord(state, clone, other, true, refuseFetch)?.sha).toBe(other);
  expect(readMaterialRecord(state)).toEqual(old);
  expect(() => refreshMaterialRecord(state, clone, 'invalid', false, refuseFetch)).toThrow('full lowercase');
  expect(() => refreshMaterialRecord(state, clone, other, false, refuseFetch)).toThrow('must not fetch');
  expect(readMaterialRecord(state)).toEqual(old);
  expect(refreshMaterialRecord(state, clone, other, false, verify)?.sha).toBe(other);
  const recorded = readMaterialRecord(state)!;
  expect(recorded.sha).toBe(other);
  expect(recorded.mtimeNs).toBeGreaterThan(old.mtimeNs);
});

test('the actual shell decision block observes remote next and the two-line record', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'preview-inputs-'));
  const git = (...args: string[]) => {
    const result = Bun.spawnSync(['git', ...args], { cwd: dir, stdout: 'pipe', stderr: 'pipe' });
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    return result.stdout.toString().trim();
  };
  git('init', '--quiet');
  git('-c', 'user.name=Preview test', '-c', 'user.email=preview@example.invalid', 'commit', '--quiet', '--allow-empty', '-m', 'fixture');
  const original = git('rev-parse', 'HEAD');
  git('branch', 'next');
  git('remote', 'add', 'origin', dir);
  const source = readFileSync('scripts/preview-next.sh', 'utf8');
  const start = source.indexOf('\nrecorded=') + 1;
  const end = source.indexOf('\n[[ "$action" = build ]]', start);
  expect(start).toBeGreaterThan(0); expect(end).toBeGreaterThan(start);
  // Only the real read/decision block: no install, provenance fetch, reset, PM2 or setup.
  const block = source.slice(start, end);
  const scriptDir = resolve('scripts');
  const state = join(dir, '.material-sha');
  const failure = join(dir, '.material-failure');
  const clone = join(dir, 'material-next');
  const pollCount = join(dir, 'polls');
  const run = async (version: string, head = sha) => {
    writeFileSync(pollCount, '');
    const prelude = `set -euo pipefail
fail() { echo "$*" >&2; exit 1; }
runtime="$1"
script_dir="$2"
registry_next="$3"
registry_latest="$4"
material_state="$5"
material_failure="$6"
material_clone="$7"
version_tool="$script_dir/../src/server/preview-version.ts"
material_head_fixture="$8"
poll_count="$9"
DRY_RUN=1
git() {
  if [[ "$*" = "ls-remote --exit-code https://github.com/floor/material refs/heads/next" ]]; then
    printf '1' >> "$poll_count"
    printf '%s\trefs/heads/next\n' "$material_head_fixture"
  else
    command git "$@"
  fi
}
npm() {
  case "$2" in
    material@next) printf '%s\n' "$registry_next";;
    material@latest) printf '%s\n' "$registry_latest";;
    *) exit 1;;
  esac
}
`;
    const child = Bun.spawn(['bash', '-c', prelude + block, 'fixture', process.execPath, scriptDir, version, latest, state, failure, clone, head, pollCount],
      { cwd: dir, stdout: 'pipe', stderr: 'pipe' });
    const [code, out, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
    if (error) expect(error).toBe('cannot select a verified material registry version.\n');
    return { code, out, polls: readFileSync(pollCount, 'utf8').length };
  };
  writeFileSync(join(dir, '.preview-version'), record(next, original));
  expect(await run(next)).toMatchObject({ code: 0, out: expect.stringContaining('skip: material@next') });
  git('-c', 'user.name=Preview test', '-c', 'user.email=preview@example.invalid', 'commit', '--quiet', '--allow-empty', '-m', 'next moved');
  git('branch', '-f', 'next', 'HEAD');
  const changed = await run(next);
  expect(changed.code).toBe(0); expect(changed.out).toContain('build: material@next');
  expect(changed.out).toContain(git('rev-parse', 'next'));
  writeFileSync(join(dir, '.preview-version'), record('3.18.0-next.9', git('rev-parse', 'next')));
  expect((await run(next)).out).toContain('build: material@next');
  expect((await run(latest)).out).toContain(`build: material@latest ${latest}`);
  writeFileSync(state, `${sha}\n`);
  expect(await run(next)).toMatchObject({ code: 0, polls: 0, out: expect.stringContaining('build: material@next') });
  mkdirSync(clone);
  utimesSync(state, 1_000, 1_000);
  expect(await run('invalid npm response')).toMatchObject({ polls: 1 });
  expect((await run('invalid npm response')).out).toContain(`build: material source ${sha}`);
  const attemptedDispatch = readMaterialRecord(state)!;
  writeSourceFailure(failure, sha, 'material-source', String(attemptedDispatch.mtimeNs));
  const skipped = { code: 0, out: expect.stringContaining(
    `skip: material ${sha} failed (material-source); waiting for a new dispatch or a manual run`,
  ) };
  expect(await run(next)).toMatchObject({ ...skipped, polls: 1 });
  expect(readMaterialRecord(state)).toEqual(attemptedDispatch);
  expect((await run('invalid npm response', other)).out).toContain(`build: material source ${other}`);
  expect(readMaterialRecord(state)).toEqual(attemptedDispatch);

  // The new dispatch can land before the earlier build writes its failure marker.
  utimesSync(state, 1_001, 1_001);
  writeSourceFailure(failure, sha, 'material-source', String(attemptedDispatch.mtimeNs));
  expect((await run('invalid npm response')).out).toContain(`build: material source ${sha}`);
  writeSourceFailure(failure, sha, 'material-source', String(readMaterialRecord(state)!.mtimeNs));
  expect(await run(next)).toMatchObject(skipped);

  // A different SHA is eligible even when its state has an older timestamp.
  writeFileSync(state, `${other}\n`);
  utimesSync(state, 999, 999);
  expect((await run('invalid npm response', other)).out).toContain(`build: material source ${other}`);
  writeFileSync(state, `${sha}\n`);
  writeFileSync(join(dir, '.preview-version'), record(sha, git('rev-parse', 'next')));
  expect((await run('invalid npm response')).out).toContain(`skip: material source ${sha}`);
});

test('a symlink cannot be used as a material failure marker', () => {
  const dir = mkdtempSync(join(tmpdir(), 'preview-failure-'));
  const failure = join(dir, 'failure');
  const target = join(dir, 'target');
  writeFileSync(target, 'untouched');
  symlinkSync(target, failure);
  expect(() => writeSourceFailure(failure, sha, 'material-source', '1000')).toThrow();
  expect(readFileSync(target, 'utf8')).toBe('untouched');
});

test('only full commits reachable from the approved add-ons next are eligible', () => {
  const dir = mkdtempSync(join(tmpdir(), 'addons-next-'));
  const git = (...args: string[]) => {
    const result = Bun.spawnSync(['git', ...args], { cwd: dir, stdout: 'pipe', stderr: 'pipe' });
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    return result.stdout.toString().trim();
  };
  const commit = (message: string) => git('-c', 'user.name=Preview test', '-c', 'user.email=preview@example.invalid',
    'commit', '--quiet', '--allow-empty', '-m', message);
  git('init', '--quiet');
  commit('on next');
  const next = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/next', next);
  commit('off next');
  const offNext = git('rev-parse', 'HEAD');
  expect(requireOnAddonsNext(dir, next)).toBe(next);
  expect(() => requireOnAddonsNext(dir, next.slice(0, 8))).toThrow('full lowercase');
  expect(() => requireOnAddonsNext(dir, offNext)).toThrow('outside material-addons next');
  // main alone is not the approved ref any more.
  git('update-ref', '-d', 'refs/remotes/origin/next');
  git('update-ref', 'refs/remotes/origin/main', next);
  expect(() => requireOnAddonsNext(dir, next)).toThrow();
  git('remote', 'add', 'origin', 'https://github.com/floor/material');
  expect(() => fetchAddonsNext(dir, next)).toThrow('approved origin');
});

test('add-ons and material failures are tracked independently', () => {
  const dir = mkdtempSync(join(tmpdir(), 'preview-independent-failures-'));
  const materialFailure = join(dir, '.material-failed');
  const addonsFailure = join(dir, '.addons-failed');
  writeSourceFailure(materialFailure, sha, 'material-source', '1000');
  expect(addonsFailurePhase(addonsFailure, sha, other, next)).toBe('');
  writeAddonsFailure(addonsFailure, sha, 'addons-source', other, next);
  expect(addonsFailurePhase(addonsFailure, sha, other, next)).toBe('addons-source');
  expect(addonsFailurePhase(addonsFailure, other, other, next)).toBe('');
  expect(addonsFailurePhase(addonsFailure, sha, other, latest)).toBe('');
  expect(addonsFailurePhase(addonsFailure, sha, sha, next)).toBe('addons-source');
  writeAddonsFailure(addonsFailure, sha, 'candidate-build', other, next);
  expect(addonsFailurePhase(addonsFailure, sha, other, next)).toBe('candidate-build');
  expect(addonsFailurePhase(addonsFailure, sha, sha, next)).toBe('');
  expect(readFileSync(materialFailure, 'utf8')).toBe(`${sha}\tmaterial-source\t1000\n`);
});

test('the gate builds and installs both packages in dependency order', async () => {
  const script = resolve('scripts/material-source-gates.sh');
  const dir = mkdtempSync(join(tmpdir(), 'addons-gate-order-'));
  const harness = `
git() { return 0; }
bun() {
  printf '%s\n' "$2" >> operations
  case "$2" in
    build|addons-build) printf 'verified-package.tgz\tsha512-fixture\n' ;;
    install|addons-install) printf '3.20.0+aaaaaaaa\n' ;;
    *) return 1 ;;
  esac
}
source "$1" "$2" "$3" "$4" "$5"`;
  const child = Bun.spawn(['bash', '-c', harness, 'fixture', script, sha, 'material-next', other, 'material-addons-main'],
    { cwd: dir, stdout: 'pipe', stderr: 'pipe' });
  const [code, out, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
  expect(code, error).toBe(0);
  expect(readFileSync(join(dir, 'operations'), 'utf8')).toBe('build\ninstall\naddons-build\naddons-install\n');
  expect(out).toContain(`Source gate material-addons 3.20.0+aaaaaaaa; ${other}`);
});

test('the installed add-ons tarball resolves its material peer to the verified source package', async () => {
  const helper = resolve('scripts/material-from-source.ts');
  const dir = mkdtempSync(join(tmpdir(), 'addons-source-peer-'));
  const checkout = join(dir, 'site');
  mkdirSync(checkout);
  writeFileSync(join(checkout, 'package.json'), '{}');
  async function install(name: string, commit: string, peer?: string) {
    const source = mkdtempSync(join(dir, 'package-'));
    const packageDir = join(source, 'package');
    mkdirSync(packageDir);
    writeFileSync(join(packageDir, 'index.js'), 'export const fixture = true;');
    writeFileSync(join(packageDir, 'package.json'), JSON.stringify({
      name, version: '3.20.0', main: './index.js', md3PreviewCommit: commit,
      ...(peer && { peerDependencies: { material: '^3.15.1' }, md3PreviewMaterial: peer }),
    }));
    const archive = join(source, `${name}-${commit}.tgz`);
    const tar = Bun.spawnSync(['tar', '-czf', archive, '-C', source, 'package']);
    expect(tar.exitCode).toBe(0);
    const integrity = 'sha512-' + new Bun.CryptoHasher('sha512').update(readFileSync(archive)).digest('base64');
    const mode = name === 'material' ? 'install' : 'addons-install';
    const child = Bun.spawn([process.execPath, helper, mode, commit, archive, integrity, checkout],
      { cwd: checkout, stdout: 'pipe', stderr: 'pipe' });
    const [exit, out, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
    return { exit, out: out.trim(), error };
  }

  try {
    const material = await install('material', sha);
    expect(material.exit, material.error).toBe(0);
    const addons = await install('material-addons', other, sha);
    expect(addons.exit, addons.error).toBe(0);
    expect(addons.out).toBe('3.20.0+bbbbbbbb');
    expect(Bun.resolveSync('material', join(checkout, 'node_modules/material-addons')))
      .toBe(join(checkout, 'node_modules/material/index.js'));
    const mismatch = await install('material-addons', other, other);
    expect(mismatch.exit).toBe(1);
    expect(mismatch.error).toContain('Installing material-addons changed its material peer.');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the preview probes build inputs independently and only records a healthy candidate', () => {
  const script = readFileSync('scripts/preview-next.sh', 'utf8');
  expect(script).toContain('ls-remote --exit-code https://github.com/floor/material-addons refs/heads/next');
  expect(script).toContain('[[ "$addons_commit" = "$running_addons" ]] || action=build');
  const stage = script.indexOf('stage=$(mktemp');
  const material = script.indexOf('if ! install_source_material', stage);
  const addons = script.indexOf('if install_source_addons', material);
  const health = script.indexOf('phase=live-health', addons);
  expect(stage).toBeGreaterThan(0);
  expect(material).toBeGreaterThan(stage);
  expect(addons).toBeGreaterThan(material);
  expect(health).toBeGreaterThan(addons);
  expect(script.indexOf(`printf '%s\\n' "$addons_commit" >> "$version_file"`, health)).toBeGreaterThan(health);
});

test('the candidate is built with the photos the live preview has encoded', () => {
  const script = readFileSync('scripts/preview-next.sh', 'utf8'), start = script.indexOf('build_and_probe() {');
  const run = Bun.spawnSync(['bash', '-c', `${script.slice(start, script.indexOf('\n}\n', start) + 3)}
bun() { echo "$PWD: $* with $MD3_PHOTOS_FROM"; return 1; }
bun=bun version=1 built_short=2 stage=/usr dir='/a preview'
build_and_probe || echo refused`]);
  expect(run.stdout.toString()).toBe('/usr: run build with /a preview/dist\nrefused\n');
});

test('reset, provenance, lock validation and healthy state recording use the selected inputs', () => {
  const source = readFileSync('scripts/preview-next.sh', 'utf8');
  expect(source).toContain('git fetch origin next');
  expect(source).toContain('git worktree add --detach');
  expect(source).toContain('git reset --hard "$built_sha"');
  expect(source).toContain('phase=candidate-health');
  expect(source).toContain('if ! install_source_material; then');
  expect(source).toContain('source-failed "$material_failure" "$material_commit" "$phase" "$dispatch_mtime"');
  expect(source).toContain('preview_recover_failure');
  expect(source).not.toContain('origin/main');
  expect(source).not.toContain('git fetch origin main');
  expect(source).toContain('verify "$version" "$integrity"');
  expect(source).toContain('lock "$version" "$expected_integrity" "$stage/bun.lock"');
  expect(source).toContain('"material@$version"');
  expect(source).toContain('md3-preview');
  expect(source).toContain('material $version${addons_version:+; material-addons $addons_version}; next $built_short');
  expect(source).not.toContain('Preview: material $version</strong>');
  expect(source).toContain('printf \'%s\\n\' "$material_key" "$built_sha" > "$version_file"');
  expect(source.indexOf('verify "$version"')).toBeLessThan(source.indexOf('\ngit fetch origin next'));
  expect(source.indexOf('printf \'%s\\n\' "$material_key" "$built_sha"')).toBeGreaterThan(source.indexOf('phase=live-health'));
});
