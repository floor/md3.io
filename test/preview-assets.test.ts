import { test, expect } from 'bun:test';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('asset retention is bounded to the current and immediately previous build', async () => {
  const { retainPreviousAssets } = await import('../scripts/preview-retain-assets');
  const root = mkdtempSync(join(tmpdir(), 'preview-assets-'));
  const builds = ['a', 'b', 'c'].map(name => { const path = join(root, name); mkdirSync(path); writeFileSync(join(path, `${name}.hash.js`), name); writeFileSync(join(path, 'manifest.json'), name); return path; });
  retainPreviousAssets(builds[0]!, builds[1]!);
  expect(existsSync(join(builds[1]!, 'a.hash.js'))).toBe(true);
  retainPreviousAssets(builds[1]!, builds[2]!);
  expect(existsSync(join(builds[2]!, 'a.hash.js'))).toBe(false);
  expect(existsSync(join(builds[2]!, 'b.hash.js'))).toBe(true);
  expect(existsSync(join(builds[2]!, 'c.hash.js'))).toBe(true);
  expect(readFileSync(join(builds[2]!, 'manifest.json'), 'utf8')).toBe('c');
});

