import { expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { cleanupCandidatePath } from '../scripts/cleanup-material-rc';

const artifact = () => {
  const root = mkdtempSync(join(tmpdir(), 'material-rc-cleanup-'));
  const path = join(root, 'candidate.tgz');
  writeFileSync(path, 'retained candidate');
  return { root, path };
};

test('cleanup uses gio trash when trash is unavailable', () => {
  const { path } = artifact();
  const commands: string[][] = [], warnings: string[] = [];
  cleanupCandidatePath(path, {
    which: name => name === 'gio' ? '/fixture/gio' : null,
    run: command => { commands.push(command); return { exitCode: 0 }; },
    warn: message => warnings.push(message),
  });
  expect(commands).toEqual([['/fixture/gio', 'trash', path]]);
  expect(warnings).toEqual([]);
});

test('cleanup command failures warn and preserve the artifact instead of throwing', () => {
  const { path } = artifact();
  const warnings: string[] = [];
  expect(() => cleanupCandidatePath(path, {
    which: name => `/fixture/${name}`,
    run: () => { throw new Error('forced spawn failure'); },
    warn: message => warnings.push(message),
  })).not.toThrow();
  expect(readFileSync(path, 'utf8')).toBe('retained candidate');
  expect(warnings).toEqual([`material:rc: cleanup unavailable or failed; retained artifact at ${path}`]);
});

test('real cleanup CLI with PATH lacking trash and gio leaves the artifact, warns, and keeps the original exit status', async () => {
  const { root, path } = artifact();
  const emptyPath = join(root, 'empty-path');
  mkdirSync(emptyPath);
  const helper = resolve(import.meta.dir, '../scripts/cleanup-material-rc.ts');
  const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
  const cleanup = `${quote(process.execPath)} ${quote(helper)} ${quote(path)}`;
  const proc = Bun.spawn(['/bin/bash', '-c', `set -euo pipefail\ncleanup() { ${cleanup} || true; }\ntrap cleanup EXIT\nexit 23`], {
    env: { ...process.env, PATH: emptyPath }, stdout: 'pipe', stderr: 'pipe',
  });
  const [code, stderr] = await Promise.all([proc.exited, new Response(proc.stderr).text()]);
  expect(code).toBe(23);
  expect(stderr).toContain(`retained artifact at ${path}`);
  expect(readFileSync(path, 'utf8')).toBe('retained candidate');
  const direct = Bun.spawn([process.execPath, helper, path], { env: { ...process.env, PATH: emptyPath }, stdout: 'pipe', stderr: 'pipe' });
  const [directCode, warning] = await Promise.all([direct.exited, new Response(direct.stderr).text()]);
  expect(directCode).toBe(0);
  expect(warning).toContain(`retained artifact at ${path}`);
});
