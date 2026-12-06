import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { previewDecision } from '../src/server/preview-version';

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
  const end = source.indexOf('\nif [[ "${DRY_RUN:-}" = 1 ]]', start);
  expect(start).toBeGreaterThan(0); expect(end).toBeGreaterThan(start);
  // Only the real read/decision block: no install, provenance fetch, reset, PM2 or setup.
  const block = source.slice(start, end);
  const scriptDir = resolve('scripts');
  const run = async (version: string) => {
    const child = Bun.spawn(['bash', '-c', 'set -euo pipefail\nfail() { echo "$*" >&2; exit 1; }\nruntime="$1"\nscript_dir="$2"\nnext="$3"\nlatest="$4"\n' + block, 'fixture', process.execPath, scriptDir, version, latest], { cwd: dir, stdout: 'pipe', stderr: 'pipe' });
    const [code, out, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
    expect(error).toBe('');
    return { code, out };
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
});

test('reset, provenance, lock validation and healthy state recording use the selected inputs', () => {
  const source = readFileSync('scripts/preview-next.sh', 'utf8');
  expect(source).toContain('git fetch origin next');
  expect(source).toContain('git worktree add --detach');
  expect(source).toContain('git reset --hard "$built_sha"');
  expect(source).toContain('phase=candidate-health');
  expect(source).toContain('preview_recover_failure');
  expect(source).not.toContain('origin/main');
  expect(source).not.toContain('git fetch origin main');
  expect(source).toContain('verify "$version" "$integrity"');
  expect(source).toContain('lock "$version" "$expected_integrity" "$stage/bun.lock"');
  expect(source).toContain('"material@$version"');
  expect(source).toContain('md3-preview');
  expect(source).toContain('material $version; next $built_short');
  expect(source).not.toContain('Preview: material $version</strong>');
  expect(source).toContain('printf \'%s\\n\' "$version" "$built_sha" > "$version_file"');
  expect(source.indexOf('verify "$version"')).toBeLessThan(source.indexOf('\ngit fetch origin next'));
  expect(source.indexOf('printf \'%s\\n\' "$version" "$built_sha"')).toBeGreaterThan(source.indexOf('phase=live-health'));
});
