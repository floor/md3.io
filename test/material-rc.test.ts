import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  computeIntegrity,
  defaultBaseForVersion,
  extractPeerMeta,
  parseArgs,
  readBunLockMaterial,
  updateBunLockMaterial,
  verifyIntegrityMatch,
} from '../scripts/material-rc';

const root = resolve(import.meta.dir, '..');
const repoLock = readFileSync(resolve(root, 'bun.lock'), 'utf8');

describe('material:rc bun.lock handling', () => {
  test('reads the repository bun.lock material entry in registry tuple form', () => {
    const entry = readBunLockMaterial(repoLock);
    expect(entry.depVersion).toBe(entry.version);
    expect(entry.spec).toBe(`material@${entry.version}`);
    expect(entry.resolution).toBe('');
    expect(entry.integrity).toMatch(/^sha512-[A-Za-z0-9+/]+=*$/);
    expect(entry.meta.peerDependencies).toBeDefined();
    expect(entry.meta.optionalPeers).toEqual(['react', 'solid-js', 'svelte', 'vue']);
  });

  test('rewrites bun.lock with candidate version and tarball integrity while keeping registry tuple shape', () => {
    const sampleBytes = new TextEncoder().encode('material-release-candidate-tarball-bytes');
    const integrity = computeIntegrity(sampleBytes);
    const peerMeta = extractPeerMeta({
      peerDependencies: { vue: '>=3.4.20', react: '>=18', svelte: '>=5', 'solid-js': '>=1.8 <2' },
      peerDependenciesMeta: {
        vue: { optional: true },
        react: { optional: true },
        svelte: { optional: true },
        'solid-js': { optional: true },
      },
    });

    const updated = updateBunLockMaterial(repoLock, '3.18.3', integrity, peerMeta);
    const parsed = Bun.JSONC.parse(updated) as {
      workspaces: Record<string, { dependencies: Record<string, string> }>;
      packages: Record<string, unknown[]>;
    };

    expect(parsed.workspaces['']?.dependencies.material).toBe('3.18.3');
    expect(parsed.packages.material).toEqual([
      'material@3.18.3',
      '',
      {
        peerDependencies: { react: '>=18', 'solid-js': '>=1.8 <2', svelte: '>=5', vue: '>=3.4.20' },
        optionalPeers: ['react', 'solid-js', 'svelte', 'vue'],
      },
      integrity,
    ]);

    const readBack = readBunLockMaterial(updated);
    expect(readBack.version).toBe('3.18.3');
    expect(readBack.integrity).toBe(integrity);
    expect(verifyIntegrityMatch(updated, '3.18.3', integrity).ok).toBe(true);
    expect(verifyIntegrityMatch(updated, '3.18.3', 'sha512-wrong==').ok).toBe(false);
    expect(verifyIntegrityMatch(updated, '3.18.4', integrity).ok).toBe(false);
  });

  test('chooses main for stable versions and next for prereleases', () => {
    expect(defaultBaseForVersion('3.18.3')).toBe('main');
    expect(defaultBaseForVersion('3.19.0-next.1')).toBe('next');
  });

  test('parses tarball and --verify CLI options', () => {
    expect(parseArgs(['./material-3.18.3.tgz', '--base', 'next', '--commit', 'abc1234', '--no-local', '--no-gates'])).toEqual({
      tarball: './material-3.18.3.tgz',
      base: 'next',
      commit: 'abc1234',
      noLocal: true,
      noGates: true,
      noPush: false,
    });
    expect(parseArgs(['--verify', '3.18.3'])).toEqual({
      verifyVersion: '3.18.3',
      noLocal: false,
      noGates: false,
      noPush: false,
    });
    expect(() => parseArgs([])).toThrow();
    expect(() => parseArgs(['--verify', 'not-a-version'])).toThrow();
  });
});
