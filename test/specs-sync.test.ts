import { describe, expect, test } from 'bun:test';
import matrix from '../data/specs/3.17.2.json';
import coverage from '../data/specs/coverage/3.17.2.json';
import legacyMatrix from '../data/specs/3.16.10.json';
import legacyCoverage from '../data/specs/coverage/3.16.10.json';
import { validateSpecsBundle } from '../scripts/specs-sync-data';

describe('vendored specs releases', () => {
  test('the split release exports schema 1 with its measurement date and tag provenance', () => {
    expect(validateSpecsBundle(matrix, coverage, '3.17.2').rows).toBe(886);
    expect(matrix.measured).toBe('2026-12-03');
    expect(matrix.source.tag).toBe('v3.17.2');
    expect(matrix.source.commit).toBe('9bc9d74be444b77aea85dd54d6ac83af3bb0aa54');
    expect(matrix.source).toEqual(coverage.source);
    expect(matrix.commit).toBe('24ca7d6d20d9f19af80254962018f2a56f1f1649');
  });
  test('legacy 3.16.10 remains a valid matrix and coverage pair', () => {
    expect(validateSpecsBundle(legacyMatrix, legacyCoverage, '3.16.10').rows).toBeGreaterThan(0);
  });
  test('coverage counts shared token pairs once, with measured taking priority', () => {
    const priority = { 'not-applicable': 0, unmeasured: 1, measured: 2 };
    const distinct = new Map<string, keyof typeof priority>();
    for (const entry of coverage.entries) {
      const key = `${entry.file}:${entry.token}`;
      const status = entry.status as keyof typeof priority;
      if (!distinct.has(key) || priority[status] > priority[distinct.get(key)!]) distinct.set(key, status);
    }
    const statuses = [...distinct.values()];
    expect(distinct.size).toBe(coverage.totals.tokens);
    expect(statuses.filter(status => status === 'measured').length).toBe(601);
    expect(statuses.filter(status => status === 'unmeasured').length).toBe(1512);
    expect(statuses.filter(status => status === 'not-applicable').length).toBe(3);
    expect(coverage.totals.coveragePercent).toBe(28.44);
  });
  test('rejects mismatched references, missing components and unsupported percentages', () => {
    expect(() => validateSpecsBundle(matrix, { ...coverage, compose: { ...coverage.compose, version: 'different' } }, '3.17.2')).toThrow('pinned');
    expect(() => validateSpecsBundle(matrix, { ...coverage, components: coverage.components.slice(1) }, '3.17.2')).toThrow('rosters');
    expect(() => validateSpecsBundle(matrix, { ...coverage, totals: { ...coverage.totals, coveragePercent: 99 } }, '3.17.2')).toThrow('percentage');
    expect(() => validateSpecsBundle(matrix, coverage, '3.16.10')).toThrow('publication');
  });
  test('rejects a coverage link to an absent matrix row and duplicate row ids', () => {
    const entries = [{ ...coverage.entries[0]!, status: 'measured', rowId: 'missing/row' }, ...coverage.entries.slice(1)];
    expect(() => validateSpecsBundle(matrix, { ...coverage, entries }, '3.17.2')).toThrow('unknown matrix row');
    const first = matrix.components[0]!;
    const components = [{ ...first, properties: [...first.properties, first.properties[0]] }, ...matrix.components.slice(1)];
    expect(() => validateSpecsBundle({ ...matrix, components }, coverage, '3.17.2')).toThrow('Duplicate');
  });
});
