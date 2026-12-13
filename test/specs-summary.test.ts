import { describe, expect, test } from 'bun:test';
import { implementationCards, loadMatrix } from '../src/server/specs';
import { cell, componentTokens, isComposeShown, setComposeShown, tokenCoverage, tokenLegend, uniqueApplicable, excludedKeys, type Token } from '../src/server/specs-tokens';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { validateHead } from '../src/server/specs-live';
import { setSpecsRoot } from '../src/server/specs-tokens';
import { symbols } from '../src/shared/icons';

const token = (status: string, key: number): Token => ({ key: `md.comp.fixture.${key}`, components: ['fixture'], set: key % 2 ? 'common' : 'colour', stateGroup: 'enabled', toggle: 'none', kind: 'number', value: 1, read: '2026-12-09', implementations: { material: { value: 1, status } } });
const tokens = Array.from({ length: 27 }, (_, i) => token(i < 5 ? 'match' : i < 9 ? 'drift-candidate' : i === 9 ? 'accepted-deviation' : 'not-implemented', i));
const summary = (rows = tokens, provenance?: { materialVersion?: string | null; generatedAt?: string }, flutter = false) => implementationCards(loadMatrix()!, [], null, { count: rows.length, read: '2026-12-09', tokens: rows, measured: { version: 'a'.repeat(40), date: '2026-12-09' }, provenance }, flutter);

describe('Specs summary conformance', () => {
  test('5 matches plus 1 accepted deviation of 27 is 22%, with 9 measured separately', () => {
    const html = summary();
    expect(html).toContain('6 <span>of 27</span>');
    expect(html).toContain('9 measured');
    expect(html).toContain('value="22"');
    expect(html).toContain('22% conform, 6 of 27 M3 tokens match or have an accepted deviation');
    expect(html).toContain('2 token sets');
    expect(html).toContain('M3 spec updated');
  });
  test('reference and implementation figures share the applicable total, with exclusions stated', () => {
    const rows = [...tokens, token('not-applicable', 28)];
    const html = summary(rows);
    expect(html).toContain('<div class="matrix-card__figure">27</div>');
    expect(html).toContain('6 <span>of 27</span>');
    expect(html).toContain('1 not applicable to material, outside its coverage');
    expect(html).not.toContain('<div class="matrix-card__figure">28</div>');
  });
  test('zero-value Compose and Flutter cards have no ring and state why from the export', () => {
    setComposeShown(true);
    try {
      const html = summary(tokens, undefined, true);
      expect(html.match(/Not compared yet/g)).toHaveLength(2);
      expect(html.match(/<m-progress\b/g)).toHaveLength(1);
      expect(html.match(/The export carries no values for this component\./g)).toHaveLength(2);
      expect(html).not.toContain('No values declared');
    } finally { setComposeShown(); }
    // When Compose is hidden (default), only Flutter's zero-value card shows.
    if (!isComposeShown()) {
      const hidden = summary(tokens, undefined, true);
      expect(hidden).not.toContain('Compose');
      expect(hidden.match(/Not compared yet/g)).toHaveLength(1);
    }
  });
  test('a release is printed only if supplied, with the linked commit and export generation date', () => {
    const sha = 'a'.repeat(40);
    const link = `<a class="text-link" href="https://github.com/floor/material/commit/${sha}">aaaaaaa</a>`;
    expect(summary()).toContain(`material ${link}`);
    expect(summary(tokens, { materialVersion: null })).toContain(`material ${link}`);
    const html = summary(tokens, { materialVersion: '3.18.2', generatedAt: '2026-12-13T04:30:00Z' });
    expect(html).toContain('material 3.18.2');
    expect(html).toContain(`Exported 13 December 2026 · measured 9 December 2026 · ${link}`);
  });
  test('retirement is explicit, excludes the token, and has its own visible status and legend', () => {
    const row = { ...token('not-implemented', 28), retiredInM3: true, page: 'https://m3.material.io/components/carousel/specs' };
    expect(tokenCoverage([token('match', 0), row], 'material')).toMatchObject({ match: 1, retiredInM3: 1, total: 1 });
    expect(uniqueApplicable([row])).toEqual([]);
    expect(excludedKeys([row])).toEqual({ noValue: 0, notApplicable: 0, retiredInM3: 1 });
    expect(cell(row, 'material', 'material', new Map())).toContain('>Retired in M3</span>');
    expect(tokenLegend([row])).toContain('data-status-legend="retired-in-m3"');
    expect(summary([...tokens, row])).toContain('6 <span>of 27</span>');
    // The same key without the flag remains in the denominator; no inference from its name.
    expect(tokenCoverage([{ ...row, retiredInM3: false }], 'material').total).toBe(1);
  });
  test('accepted and unimplemented rows use the same distinct material symbols as the legend', () => {
    for (const [status, icon] of [['accepted-deviation', symbols.checkBox], ['not-implemented', symbols.code]] as const) {
      const row = token(status, 1);
      expect(cell(row, 'material', 'material', new Map())).toContain(icon);
      expect(tokenLegend([row])).toContain(icon);
    }
  });
  test('component exports pass through released-version and generation metadata, including a null next version', () => {
    const root = mkdtempSync(resolve(tmpdir(), 'specs-summary-'));
    const dir = resolve(root, 'data/specs/m3-tokens');
    mkdirSync(dir, { recursive: true });
    const head: Record<string, unknown> = {
      schema: 2,
      material: { commit: 'e0535489f967150b9fe2e21d1620c32aff5a4938', branch: 'v3.18.0', version: '3.18.2' },
      generatedAt: '2026-12-13T04:30:00Z',
      m3Snapshot: 'conformance/m3-tokens-all-components-2026-12-07.json',
      counts: { denominator: 27, measured: 9, match: 5, candidate: 4, differs: 0, notYetMeasured: 0, notMeasurable: 0, notImplemented: 17, acceptedDeviation: 1, notApplicable: 0 },
      files: [{ name: 'fixture.json', sha256: '0'.repeat(64) }],
    };
    const mat = head.material as Record<string, unknown>;
    writeFileSync(resolve(dir, 'fixture.json'), JSON.stringify({ schema: 3, tokens, measured: { material: { version: 'a'.repeat(40), date: '2026-12-09' } } }));
    try {
      setSpecsRoot(root);
      writeFileSync(resolve(dir, 'head.json'), JSON.stringify(head));
      expect(componentTokens('fixture')!.provenance).toEqual({ commit: mat.commit as string, materialVersion: '3.18.2', generatedAt: head.generatedAt as string });
      mat.version = null;
      writeFileSync(resolve(dir, 'head.json'), JSON.stringify(head));
      expect(componentTokens('fixture')!.provenance).toEqual({ commit: mat.commit as string, materialVersion: null, generatedAt: head.generatedAt as string });
      delete mat.version;
      writeFileSync(resolve(dir, 'head.json'), JSON.stringify(head));
      expect(componentTokens('fixture')!.provenance).toEqual({ commit: mat.commit as string, materialVersion: undefined, generatedAt: head.generatedAt as string });
      mat.version = 42;
      expect(() => validateHead(head)).toThrow('material.version');
      writeFileSync(resolve(dir, 'head.json'), JSON.stringify(head));
      expect(componentTokens('fixture')!.provenance).toEqual({});
    } finally { setSpecsRoot(); }
  });
});
