import { describe, expect, test } from 'bun:test';
import { statusOf, cell, hasValues, tokenCoverage, tokenTable, tokenLegend, type Token } from '../src/server/specs-tokens';
import { buildTokenIndex, queryTokens } from '../src/server/specs-db';

const candidate: Token = {
  key: 'md.comp.button.container.height', components: ['button'], set: 'common', stateGroup: 'enabled', toggle: 'none', kind: 'size', value: 40, read: '2026-12-07',
  implementations: { material: { value: 41, status: 'drift-candidate' }, compose: { value: 40, status: 'match' } },
};
const confirmed: Token = { ...candidate, key: 'md.comp.button.container.width', implementations: { material: { value: 42, status: 'differs' } } };
const m = (tag: string, attrs: Record<string, unknown>, children = '') => `<m-${tag} ${Object.entries(attrs).map(([k,v]) => `${k}="${v}"`).join(' ')}>${children}</m-${tag}>`;

describe('generated differences await confirmation', () => {
  test('renders a distinct neutral status instead of a confirmed difference', () => {
    expect(statusOf(candidate.implementations.material!.status)).toBe('candidate');
    expect(statusOf('has-value-different')).toBe('candidate');
    const html = cell(candidate, 'material', 'material', new Map());
    expect(html).toContain('Generated, not yet confirmed');
    expect(html).toContain('token-mark--candidate');
    expect(html).not.toContain('token-mark--differs');
    expect(html).not.toContain('Differs from M3');
    expect(cell(confirmed, 'material', 'material', new Map())).toContain('Differs from M3');
  });
  test('counts candidates as values and measured tokens, separately from confirmed differences', () => {
    expect(tokenCoverage([candidate], 'material')).toMatchObject({ candidate: 1, match: 0, differs: 0, valued: 1, share: 100, state: 'full' });
    expect(tokenCoverage([candidate, confirmed], 'material')).toMatchObject({ candidate: 1, match: 0, differs: 1, valued: 2 });
    expect(hasValues([candidate], 'material')).toBe(true);
    const table = tokenTable('Button', [candidate], m, '');
    expect(table).toContain('Only the tokens material measures in this set (1)');
    expect(table).toContain('>1 measured<');
    expect(table).toContain(' data-measured data-candidate');
  });
  test('indexes and filters candidates independently; the legend follows the filtered result', () => {
    const db = buildTokenIndex([{ component: 'button', token: candidate }, { component: 'button', token: confirmed }]);
    expect(queryTokens(db, { material: ['candidate'] })).toMatchObject({ total: 1, candidate: 1 });
    expect(queryTokens(db, { material: ['differs'] })).toMatchObject({ total: 1, candidate: 0 });
    expect(queryTokens(db, { material: ['candidate'], compose: ['match'] }).rows[0]!.token.key).toBe(candidate.key);
    expect(tokenLegend([confirmed])).not.toContain('Generated, not yet confirmed');
    expect(tokenLegend([candidate])).toContain('data-candidate-legend>');
    expect(tokenLegend([candidate], [])).toContain('data-candidate-legend hidden');
    db.close();
  });
});


test('measurement plans and unmeasurable tokens stay separate and never count as values', () => {
  const planned = { ...candidate, implementations: { material: { value: null, status: 'measured-planned' } } };
  const waiting = { ...candidate, implementations: { material: { value: null, status: 'not-yet-measured' } } };
  const impossible = { ...candidate, implementations: { material: { value: null, status: 'not-measurable' } } };
  expect(statusOf('measured-planned')).toBe('not-yet-measured');
  expect(statusOf('not-yet-measured')).toBe('not-yet-measured');
  expect(statusOf('not-measurable')).toBe('not-measurable');
  expect(tokenCoverage([planned, waiting, impossible], 'material')).toMatchObject({ valued: 0, notYetMeasured: 2, notMeasurable: 1 });
  expect(hasValues([planned, waiting, impossible], 'material')).toBe(false);
  expect(cell(planned, 'material', 'material', new Map())).toContain('Not yet measured');
  expect(cell(impossible, 'material', 'material', new Map())).toContain('token-mark--not-measurable');
  expect(cell(impossible, 'material', 'material', new Map())).toContain('Not measurable');
  expect(tokenLegend([candidate])).not.toContain('Not measurable');
  expect(tokenLegend([planned, impossible])).toContain('Not measurable');
  const db = buildTokenIndex([{ component: 'button', token: { ...planned, key: 'planned' } }, { component: 'button', token: { ...impossible, key: 'impossible' } }]);
  expect(queryTokens(db, { material: ['not-yet-measured'] })).toMatchObject({ total: 1, statusCounts: { 'not-yet-measured': 1, 'not-measurable': 0 } });
  expect(queryTokens(db, { material: ['not-measurable'] }).total).toBe(1);
  db.close();
});
