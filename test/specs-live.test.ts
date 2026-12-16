import { afterEach, describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateHead, validateTokenExport, type LiveHeadCounts } from '../src/server/specs-live';
import { componentTokens, directoryTokens, liveHead, setSpecsRoot, tokenCoverage } from '../src/server/specs-tokens';
import { componentTokenCoverage, specsComponent, specsCoverage, specsIndex, specsList, specsRows } from '../src/server/specs';
import { pullSpecsLive } from '../scripts/specs-live';

const makeTempDir = (prefix: string) => mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), `${prefix}-`));
const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

const COMMIT_A = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const COMMIT_B = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const COMMIT_C = 'cafe1234567890abcdef1234567890abcdef1234';
const COMMIT_D = 'deadbeef00000000000000000000000000000000';

const sampleToken = (key: string, status = 'match', value = 40) => ({
  key,
  component: 'buttons',
  set: 'common',
  stateGroup: 'enabled',
  toggle: 'none',
  kind: 'size',
  value: 40,
  read: '2026-12-08',
  implementations: {
    material: { value, status },
    compose: { value: 40, status: 'match' },
  },
});

const defaultCounts = (tokens: ReturnType<typeof sampleToken>[]): LiveHeadCounts => {
  const match = tokens.filter(t => t.implementations.material.status === 'match').length;
  const candidate = tokens.filter(t => t.implementations.material.status === 'drift-candidate').length;
  const differs = tokens.filter(t => t.implementations.material.status === 'differs').length;
  const notApplicable = tokens.filter(t => t.implementations.material.status === 'not-applicable').length;
  return {
    denominator: tokens.length - notApplicable,
    measured: match + candidate + differs,
    match,
    candidate,
    differs,
    notYetMeasured: 0,
    notMeasurable: 0,
    notImplemented: 0,
    notApplicable,
  };
};

const writeExport = (
  dir: string,
  opts: {
    commit?: string;
    branch?: string;
    generatedAt?: string;
    m3Snapshot?: string;
    counts?: LiveHeadCounts;
    tokens?: ReturnType<typeof sampleToken>[];
    includeHead?: boolean;
    extraFile?: string;
  } = {},
) => {
  mkdirSync(dir, { recursive: true });
  const tokens = opts.tokens ?? [sampleToken('md.comp.button.container.height')];
  const familyContent = JSON.stringify({ schema: 3, family: 'buttons', read: '2026-12-08', activeTokens: tokens.length, tokens }, null, 2);
  writeFileSync(join(dir, 'buttons-family.json'), familyContent);
  if (opts.extraFile) writeFileSync(join(dir, opts.extraFile), '{"ignored":true}');
  if (opts.includeHead !== false) {
    writeFileSync(
      join(dir, 'head.json'),
      JSON.stringify({
        schema: 1,
        material: { commit: opts.commit ?? COMMIT_A, branch: opts.branch ?? 'next' },
        generatedAt: opts.generatedAt ?? '2026-12-08T08:30:00Z',
        m3Snapshot: opts.m3Snapshot ?? '2026-12-07',
        counts: opts.counts ?? defaultCounts(tokens),
        files: [{ name: 'buttons-family.json', sha256: sha256(familyContent) }],
      }, null, 2),
    );
  }
};

const cleanupDirs: string[] = [];
const originalLive = process.env.MD3IO_SPECS_LIVE;
const originalPort = process.env.MD3_LIVE_RELOAD_PORT;

afterEach(() => {
  setSpecsRoot();
  if (originalLive === undefined) delete process.env.MD3IO_SPECS_LIVE;
  else process.env.MD3IO_SPECS_LIVE = originalLive;
  if (originalPort === undefined) delete process.env.MD3_LIVE_RELOAD_PORT;
  else process.env.MD3_LIVE_RELOAD_PORT = originalPort;
  while (cleanupDirs.length) rmSync(cleanupDirs.pop()!, { recursive: true, force: true });
});

describe('validateHead and validateTokenExport (schema 1)', () => {
  test('accepts a valid schema 1 export folder and verifies per-file sha256', () => {
    const dir = makeTempDir('specs-live-valid');
    cleanupDirs.push(dir);
    writeExport(dir, { commit: COMMIT_C, generatedAt: '2026-12-08T09:00:00Z' });
    const result = validateTokenExport(dir);
    expect(result.head.material.commit).toBe(COMMIT_C);
    expect(result.files).toBe(1);
    expect(result.tokens).toBe(1);
  });

  test('rejects invalid head.json fields', () => {
    const valid = {
      schema: 1,
      material: { commit: COMMIT_A, branch: 'next' },
      generatedAt: '2026-12-08T09:00:00Z',
      m3Snapshot: '2026-12-07',
      counts: defaultCounts([sampleToken('k')]),
      files: [{ name: 'buttons-family.json', sha256: '0'.repeat(64) }],
    };
    expect(() => validateHead({ ...valid, schema: 3 })).toThrow(/schema/);
    expect(() => validateHead({ ...valid, material: { commit: 'abcdef1', branch: 'next' } })).toThrow(/40-char/);
    expect(() => validateHead({ ...valid, generatedAt: '2026-12-08T09:00:00+02:00' })).toThrow(/ISO UTC/);
    expect(() => validateHead({ ...valid, counts: { ...valid.counts, measured: 99 } })).toThrow(/measured/);
    expect(() => validateHead({ ...valid, files: [{ name: '../evil.json', sha256: '0'.repeat(64) }] })).toThrow(/plain \.json/);
    expect(() => validateHead({ ...valid, files: [{ name: 'a.json', sha256: '0'.repeat(64) }, { name: 'a.json', sha256: '0'.repeat(64) }] })).toThrow(/duplicate/);
  });

  test('rejects missing head.json, missing listed file, sha256 mismatch, bad JSON, and bad token shape', () => {
    const missingHead = makeTempDir('specs-live-no-head');
    cleanupDirs.push(missingHead);
    writeExport(missingHead, { includeHead: false });
    expect(() => validateTokenExport(missingHead)).toThrow(/Missing head\.json/);

    const missingFile = makeTempDir('specs-live-missing-file');
    cleanupDirs.push(missingFile);
    writeExport(missingFile);
    rmSync(join(missingFile, 'buttons-family.json'));
    expect(() => validateTokenExport(missingFile)).toThrow(/Missing listed export file/);

    const badSha = makeTempDir('specs-live-bad-sha');
    cleanupDirs.push(badSha);
    writeExport(badSha);
    writeFileSync(join(badSha, 'buttons-family.json'), JSON.stringify({ schema: 3, tokens: [] }));
    expect(() => validateTokenExport(badSha)).toThrow(/sha256 mismatch/);

    const badJson = makeTempDir('specs-live-bad-json');
    cleanupDirs.push(badJson);
    const broken = '{not-json';
    writeFileSync(join(badJson, 'buttons-family.json'), broken);
    writeFileSync(join(badJson, 'head.json'), JSON.stringify({
      schema: 1,
      material: { commit: COMMIT_A, branch: 'next' },
      generatedAt: '2026-12-08T09:00:00Z',
      m3Snapshot: '2026-12-07',
      counts: defaultCounts([]),
      files: [{ name: 'buttons-family.json', sha256: sha256(broken) }],
    }));
    expect(() => validateTokenExport(badJson)).toThrow(/Invalid JSON/);

    const badToken = makeTempDir('specs-live-bad-token');
    cleanupDirs.push(badToken);
    const invalidTokens = JSON.stringify({ schema: 3, tokens: [{ key: 'k', component: 'buttons' }] });
    writeFileSync(join(badToken, 'buttons-family.json'), invalidTokens);
    writeFileSync(join(badToken, 'head.json'), JSON.stringify({
      schema: 1,
      material: { commit: COMMIT_A, branch: 'next' },
      generatedAt: '2026-12-08T09:00:00Z',
      m3Snapshot: '2026-12-07',
      counts: defaultCounts([]),
      files: [{ name: 'buttons-family.json', sha256: sha256(invalidTokens) }],
    }));
    expect(() => validateTokenExport(badToken)).toThrow(/implementations/);
  });
});

describe('validateHead (schema 2)', () => {
  const counts2 = {
    denominator: 4598, measured: 3283, match: 3084, candidate: 144, differs: 55,
    notYetMeasured: 978, notMeasurable: 38, notImplemented: 273, notApplicable: 124, acceptedDeviation: 26,
  };
  const head2 = (counts: Record<string, unknown>) => ({
    schema: 2,
    material: { commit: COMMIT_A, branch: 'next' },
    generatedAt: '2026-12-09T09:00:00Z',
    m3Snapshot: '2026-12-07',
    counts,
    files: [{ name: 'buttons-family.json', sha256: '0'.repeat(64) }],
  });

  test('accepts schema 2 with acceptedDeviation, with and without a total', () => {
    const withoutTotal = validateHead(head2(counts2));
    expect(withoutTotal.schema).toBe(2);
    expect(withoutTotal.counts.acceptedDeviation).toBe(26);
    expect(withoutTotal.counts.total).toBeUndefined();
    const withTotal = validateHead(head2({ ...counts2, total: 4722 }));
    expect(withTotal.counts.total).toBe(4722);
  });

  test('schema 1 keeps working and carries no acceptedDeviation', () => {
    const head1 = validateHead({ ...head2(counts2), schema: 1 });
    expect(head1.schema).toBe(1);
    expect(head1.counts.acceptedDeviation).toBeUndefined();
  });

  test('rejects a schema 2 head that breaks either invariant', () => {
    expect(() => validateHead(head2({ ...counts2, denominator: 4599 }))).toThrow(/denominator/);
    expect(() => validateHead(head2({ ...counts2, total: 4723 }))).toThrow(/total/);
    expect(() => validateHead(head2({ ...counts2, measured: 3284 }))).toThrow(/measured/);
  });

  test('rejects a schema 2 head with a missing or invalid acceptedDeviation', () => {
    const { acceptedDeviation: _dropped, ...without } = counts2;
    expect(() => validateHead(head2(without))).toThrow(/acceptedDeviation/);
    expect(() => validateHead(head2({ ...counts2, acceptedDeviation: -1 }))).toThrow(/acceptedDeviation/);
    expect(() => validateHead(head2({ ...counts2, acceptedDeviation: 1.5 }))).toThrow(/acceptedDeviation/);
  });
});

describe('pullSpecsLive', () => {
  test('swaps only listed files, detects unchanged, warns on count drift, and keeps last good copy on failures', async () => {
    const root = makeTempDir('specs-live-root');
    const source = makeTempDir('specs-live-src');
    cleanupDirs.push(root, source);

    writeExport(source, { commit: COMMIT_A, generatedAt: '2026-12-08T08:00:00Z', extraFile: 'unlisted.json' });
    const logs: string[] = [];
    const first = await pullSpecsLive({ source, root, log: line => logs.push(line) });
    expect(first.status).toBe('updated');
    expect(first.countWarnings).toEqual([]);
    expect(existsSync(join(root, '.specs-live/current/buttons-family.json'))).toBe(true);
    expect(existsSync(join(root, '.specs-live/current/unlisted.json'))).toBe(false);

    const second = await pullSpecsLive({ source, root, log: line => logs.push(line) });
    expect(second.status).toBe('unchanged');
    expect(logs.at(-1)).toContain('unchanged');

    // Count mismatch logs a warning without failing the swap.
    const skewedCounts: LiveHeadCounts = {
      denominator: 99, measured: 1, match: 1, candidate: 0, differs: 0,
      notYetMeasured: 0, notMeasurable: 0, notImplemented: 5, notApplicable: 0,
    };
    writeExport(source, { commit: COMMIT_B, generatedAt: '2026-12-08T08:02:00Z', counts: skewedCounts });
    const warned = await pullSpecsLive({ source, root, log: line => logs.push(line) });
    expect(warned.status).toBe('updated');
    expect(warned.countWarnings?.length).toBeGreaterThan(0);
    expect(logs.some(line => line.includes('warning: tokenCoverage differs'))).toBe(true);

    // Bad JSON leaves current/ untouched (still COMMIT_B).
    writeFileSync(join(source, 'buttons-family.json'), '{broken');
    const badJson = await pullSpecsLive({ source, root, log: line => logs.push(line) });
    expect(badJson.status).toBe('failed');
    expect(JSON.parse(readFileSync(join(root, '.specs-live/current/head.json'), 'utf8')).material.commit).toBe(COMMIT_B);

    // Missing head.json leaves current/ untouched.
    writeExport(source, { commit: COMMIT_C, generatedAt: '2026-12-08T08:05:00Z', includeHead: false });
    rmSync(join(source, 'head.json'), { force: true });
    const missingHead = await pullSpecsLive({ source, root, log: line => logs.push(line) });
    expect(missingHead.status).toBe('failed');
    expect(JSON.parse(readFileSync(join(root, '.specs-live/current/head.json'), 'utf8')).material.commit).toBe(COMMIT_B);

    // sha256 mismatch leaves current/ untouched.
    writeExport(source, { commit: COMMIT_C, generatedAt: '2026-12-08T08:10:00Z' });
    writeFileSync(join(source, 'buttons-family.json'), JSON.stringify({ schema: 3, tokens: [] }));
    const badSha = await pullSpecsLive({ source, root, log: line => logs.push(line) });
    expect(badSha.status).toBe('failed');
    expect(JSON.parse(readFileSync(join(root, '.specs-live/current/head.json'), 'utf8')).material.commit).toBe(COMMIT_B);

    // Missing listed file leaves current/ untouched.
    writeExport(source, { commit: COMMIT_C, generatedAt: '2026-12-08T08:15:00Z' });
    rmSync(join(source, 'buttons-family.json'));
    const missingListed = await pullSpecsLive({ source, root, log: line => logs.push(line) });
    expect(missingListed.status).toBe('failed');
    expect(JSON.parse(readFileSync(join(root, '.specs-live/current/head.json'), 'utf8')).material.commit).toBe(COMMIT_B);
  });
});

describe('global export key accounting', () => {
  function sharedExport(buttonStatus: string, splitStatus: string) {
    const root = makeTempDir('specs-global-shared');
    cleanupDirs.push(root);
    const dir = join(root, 'data/specs/m3-tokens');
    const key = 'md.comp.button.elevated.container.color';
    writeExport(dir, { tokens: [sampleToken(key, buttonStatus)], includeHead: false });
    const split = { ...sampleToken(key, splitStatus), component: 'split-button' };
    writeFileSync(join(dir, 'split-button-family.json'), JSON.stringify({ schema: 4, family: 'split-button', tokens: [split] }));
    setSpecsRoot(root);
    return dir;
  }

  test('a shared match/NA key counts once as match; component rows keep their states', () => {
    const dir = sharedExport('match', 'not-applicable');
    const tokens = directoryTokens(dir);
    expect(tokens).toHaveLength(1);
    expect(tokens[0]!.owner).toBe('buttons');
    expect(tokenCoverage(tokens, 'material')).toMatchObject({ rawTotal: 1, total: 1, match: 1, notApplicable: 0 });
    expect(componentTokens('button')!.tokens[0]!.implementations.material!.status).toBe('match');
    expect(componentTokens('split-button')!.tokens[0]!.implementations.material!.status).toBe('not-applicable');
  });

  test('a non-owner measurement wins over the canonical owner exclusion', () => {
    const tokens = directoryTokens(sharedExport('not-applicable', 'match'));
    expect(tokens).toHaveLength(1);
    expect(tokens[0]!.owner).toBe('buttons');
    expect(tokens[0]!.components).toEqual(['button']);
    expect(tokenCoverage(tokens, 'material')).toMatchObject({ total: 1, match: 1, notApplicable: 0 });
  });

  test('canonical ownership follows the key stem, not file order, with alphabetical fallback', () => {
    const dir = sharedExport('match', 'not-applicable');
    const shared = sampleToken('md.comp.zeta.container.height');
    for (const family of ['alpha', 'zeta']) writeFileSync(join(dir, `${family}-family.json`), JSON.stringify({ schema: 4, tokens: [{ ...shared, component: family }] }));
    const unowned = { ...shared, key: 'md.comp.other.container.height' };
    for (const family of ['alpha', 'zeta']) {
      const path = join(dir, `${family}-family.json`);
      const data = JSON.parse(readFileSync(path, 'utf8'));
      data.tokens.push({ ...unowned, component: family });
      writeFileSync(path, JSON.stringify(data));
    }
    const tokens = directoryTokens(dir);
    expect(tokens.find(t => t.key === shared.key)!.owner).toBe('zeta');
    expect(tokens.find(t => t.key === unowned.key)!.owner).toBe('alpha');
    expect(tokens).toHaveLength(3);
  });
});

describe('pullSpecsLive count comparison', () => {
  test('warns when the head notImplemented count differs from the tokens', async () => {
    const root = makeTempDir('specs-live-root-notimpl');
    const source = makeTempDir('specs-live-src-notimpl');
    cleanupDirs.push(root, source);
    writeExport(source, { tokens: [sampleToken('md.comp.button.container.height', 'not-implemented')] });
    const logs: string[] = [];
    const result = await pullSpecsLive({ source, root, log: line => logs.push(line) });
    expect(result.status).toBe('updated');
    expect(result.countWarnings?.join(', ')).toContain('notImplemented');
    expect(result.countWarnings?.join(', ')).not.toContain('notYetMeasured');
  });
});

describe('live mode gating, banner, and cache invalidation', () => {
  test('ignores .specs-live/current when flag is off or MD3_LIVE_RELOAD_PORT is unset', () => {
    const root = makeTempDir('specs-live-gated');
    cleanupDirs.push(root);
    writeExport(join(root, 'data/specs/m3-tokens'), {
      includeHead: false,
      tokens: [sampleToken('md.comp.button.kept.height')],
    });
    writeExport(join(root, '.specs-live/current'), {
      commit: COMMIT_C,
      generatedAt: '2026-12-08T09:15:00Z',
      tokens: [sampleToken('md.comp.button.live.height')],
    });
    setSpecsRoot(root);

    // Flag off, dev port set.
    process.env.MD3_LIVE_RELOAD_PORT = '4301';
    delete process.env.MD3IO_SPECS_LIVE;
    expect(liveHead()).toBeNull();
    expect(componentTokens('button')?.tokens.map(t => t.key)).toEqual(['md.comp.button.kept.height']);
    expect(specsIndex([]).html).not.toContain('Live, unreviewed:');
    expect(specsCoverage().html).not.toContain('Live, unreviewed:');
    expect(specsComponent('button')?.html).not.toContain('Live, unreviewed:');

    // Flag on, dev port unset.
    delete process.env.MD3_LIVE_RELOAD_PORT;
    process.env.MD3IO_SPECS_LIVE = '1';
    expect(liveHead()).toBeNull();
    expect(componentTokens('button')?.tokens.map(t => t.key)).toEqual(['md.comp.button.kept.height']);
    expect(specsIndex([]).html).not.toContain('Live, unreviewed:');
  });

  test('shows no banner and picks up swaps without restart when both dev port and MD3IO_SPECS_LIVE=1 are set', async () => {
    const root = makeTempDir('specs-live-active');
    const source = makeTempDir('specs-live-active-src');
    cleanupDirs.push(root, source);

    writeExport(join(root, 'data/specs/m3-tokens'), {
      includeHead: false,
      tokens: [sampleToken('md.comp.button.kept.height')],
    });
    writeExport(source, {
      commit: COMMIT_C,
      generatedAt: '2026-12-08T09:20:00Z',
      tokens: [sampleToken('md.comp.button.live.one')],
    });
    expect((await pullSpecsLive({ source, root, log: () => {} })).status).toBe('updated');

    setSpecsRoot(root);
    process.env.MD3_LIVE_RELOAD_PORT = '4301';
    process.env.MD3IO_SPECS_LIVE = '1';

    expect(liveHead()?.material.commit).toBe(COMMIT_C);
    expect(componentTokens('button')?.tokens.map(t => t.key)).toEqual(['md.comp.button.live.one']);
    expect(specsIndex([]).html).not.toContain('Live, unreviewed');
    expect(specsCoverage().html).not.toContain('Live, unreviewed');
    expect(specsComponent('button')?.html).not.toContain('Live, unreviewed');
    expect(specsList().html).not.toContain('Live, unreviewed');
    expect(specsRows(new URLSearchParams())?.total).toBe(1);

    // Swap in a newer export and verify all caches update without restart.
    writeExport(source, {
      commit: COMMIT_D,
      generatedAt: '2026-12-08T09:25:00Z',
      tokens: [sampleToken('md.comp.button.live.one'), sampleToken('md.comp.button.live.two')],
    });
    expect((await pullSpecsLive({ source, root, log: () => {} })).status).toBe('updated');

    expect(componentTokenCoverage()[0]?.own.tokens).toHaveLength(2);
    expect(specsIndex([]).html).not.toContain('Live, unreviewed');
    expect(specsCoverage().html).not.toContain('Live, unreviewed');
    expect(specsComponent('button')?.html).not.toContain('Live, unreviewed');
    expect(specsList().html).not.toContain('Live, unreviewed');
    expect(specsRows(new URLSearchParams())?.total).toBe(2);
  });
});
