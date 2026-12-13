import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  classifyTarballSource,
  computeIntegrity,
  defaultBaseForVersion,
  extractPeerMeta,
  parseArgs,
  readBunLockMaterial,
  resolveVerifiedHead,
  rewriteForFileLocator,
  sanitizeArtifactName,
  updateBunLockMaterial,
  validateAgentSignature,
  validateTarballMembers,
  verifyIntegrityMatch,
} from '../scripts/material-rc';

const root = resolve(import.meta.dir, '..');
const repoLock = readFileSync(resolve(root, 'bun.lock'), 'utf8');
const repoPkg = readFileSync(resolve(root, 'package.json'), 'utf8');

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

  test('rejects a nonempty tuple resolution in bun.lock', () => {
    const tampered = repoLock.replace(
      /("material":\s*\["material@[^"]+",\s*)""/,
      '$1"https://evil.example/material.tgz"',
    );
    expect(() => readBunLockMaterial(tampered)).toThrow(/empty registry resolution/);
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

  test('rewrites only material to a temporary file locator while preserving all other packages', () => {
    const { pkgText, lockText } = rewriteForFileLocator(repoPkg, repoLock, './.material-rc-3.99.0.tgz');
    const parsedPkg = JSON.parse(pkgText) as { dependencies: Record<string, string> };
    const parsedLock = Bun.JSONC.parse(lockText) as {
      workspaces: Record<string, { dependencies: Record<string, string> }>;
      packages: Record<string, unknown[]>;
    };
    expect(parsedPkg.dependencies.material).toBe('file:./.material-rc-3.99.0.tgz');
    expect(parsedPkg.dependencies.eta).toBe('4.5.1');
    expect(parsedLock.workspaces['']?.dependencies.material).toBe('file:./.material-rc-3.99.0.tgz');
    expect(parsedLock.packages.material?.[0]).toBe('material@./.material-rc-3.99.0.tgz');
    expect(parsedLock.packages.material?.length).toBe(3);
    expect(parsedLock.packages['material-addons']?.[0]).toBe('material-addons@3.2.0');
  });

  test('chooses main for stable versions and next for prereleases', () => {
    expect(defaultBaseForVersion('3.18.3')).toBe('main');
    expect(defaultBaseForVersion('3.19.0-next.1')).toBe('next');
  });

  test('parses tarball and --verify CLI options', () => {
    expect(parseArgs(['./material-3.18.3.tgz', '--base', 'next', '--commit', 'abc1234', '--agent', 'Gemini Neon 4 · implementer', '--no-local', '--no-gates'])).toEqual({
      tarball: './material-3.18.3.tgz',
      base: 'next',
      commit: 'abc1234',
      agent: 'Gemini Neon 4 · implementer',
      noLocal: true,
      noGates: true,
      noPush: false,
    });
    const head = '0eb122a29d63c18a6e61481bc2b0eadcbdbc8e31';
    expect(parseArgs(['--verify', '3.18.3', '--head', head])).toEqual({
      verifyVersion: '3.18.3',
      verifyHead: head,
      noLocal: false,
      noGates: false,
      noPush: false,
    });
    expect(() => parseArgs([])).toThrow();
    expect(() => parseArgs(['--verify', 'not-a-version'])).toThrow();
    expect(() => parseArgs(['--verify', '3.18.3', '--head', 'short'])).toThrow();
  });
});

describe('material:rc security and verification guards', () => {
  test('allows only https:// URLs or local paths and strips transport credentials from artifact names', () => {
    expect(classifyTarballSource('https://user:secret@artifacts.example/dl/material-3.18.3.tgz?sig=secret-token').kind).toBe('https');
    expect(sanitizeArtifactName('https://user:secret@artifacts.example/dl/material-3.18.3.tgz?sig=secret-token', '3.18.3')).toBe('material-3.18.3.tgz');
    expect(sanitizeArtifactName('https://artifacts.example/download?token=abc', '3.18.3')).toBe('material-3.18.3.tgz');
    expect(() => classifyTarballSource('http://insecure.example/material-3.18.3.tgz')).toThrow(/only https:\/\//);
    expect(() => classifyTarballSource('file:///tmp/material-3.18.3.tgz')).toThrow(/only https:\/\//);
  });

  test('validates tarball member types and paths before extraction', () => {
    const okVerbose = [
      'drwxr-xr-x  0 0      0           0 Dec 13 05:00 package/',
      '-rw-r--r--  0 0      0         123 Dec 13 05:00 package/package.json',
      '-rw-r--r--  0 0      0         456 Dec 13 05:00 package/dist/index.js',
    ].join('\n');
    const okPaths = ['package/', 'package/package.json', 'package/dist/index.js'].join('\n');
    expect(() => validateTarballMembers(okVerbose, okPaths)).not.toThrow();

    // Symlink
    expect(() => validateTarballMembers(
      'lrwxr-xr-x  0 0 0 0 Dec 13 05:00 package/link -> /etc/passwd',
      'package/link',
    )).toThrow(/disallowed member type/);

    // Hardlink
    expect(() => validateTarballMembers(
      'hrw-r--r--  0 0 0 0 Dec 13 05:00 package/h link to /etc/passwd',
      'package/h',
    )).toThrow(/disallowed member type/);

    // Path traversal
    expect(() => validateTarballMembers(
      '-rw-r--r--  0 0 0 10 Dec 13 05:00 package/../escape.txt',
      'package/../escape.txt',
    )).toThrow(/outside package\//);

    // Outside package/
    expect(() => validateTarballMembers(
      '-rw-r--r--  0 0 0 10 Dec 13 05:00 other/package.json',
      'other/package.json',
    )).toThrow(/outside package\//);

    // Missing package/package.json
    expect(() => validateTarballMembers(
      '-rw-r--r--  0 0 0 10 Dec 13 05:00 package/dist/index.js',
      'package/dist/index.js',
    )).toThrow(/missing package\/package\.json/);
  });

  test('binds verification strictly to expected full head sha', () => {
    const head = '0eb122a29d63c18a6e61481bc2b0eadcbdbc8e31';
    const other = '1111111111111111111111111111111111111111';
    expect(resolveVerifiedHead(head, head)).toBe(head);
    expect(() => resolveVerifiedHead(head, undefined)).toThrow(/MATERIAL_RC_VERIFY_HEAD/);
    expect(() => resolveVerifiedHead(head, other)).toThrow(/does not match expected head/);
  });

  test('requires a valid Agent signature when publishing', () => {
    expect(validateAgentSignature('Gemini Neon 4 · implementer')).toBe('Gemini Neon 4 · implementer');
    expect(() => validateAgentSignature(undefined)).toThrow(/Agent signature/);
    expect(() => validateAgentSignature('')).toThrow(/Agent signature/);
    expect(() => validateAgentSignature('missing-separator')).toThrow(/Agent signature/);
  });
});
