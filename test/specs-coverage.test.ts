import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { componentTokenCoverage } from '../src/server/specs';
import { isComposeShown, tokenCoverage, type Token } from '../src/server/specs-tokens';

const get = (path: string) => handleRequest(new Request(`http://localhost${path}`));

describe('specs coverage', () => {
  test('the API pages every Compose token, filtered by status, kind and search', async () => {
    const all = await (await get('/api/specs/coverage/?limit=5')).json() as { total: number; items: { group: string; csv: string[] }[] };
    expect(all.total).toBeGreaterThan(2000);
    expect(all.items).toHaveLength(5);
    const measured = await (await get('/api/specs/coverage/?status=measured&limit=2500')).json() as typeof all;
    expect(measured.items.every(item => item.csv[5] === 'measured' && item.csv[6]!.includes('/'))).toBe(true);
    const search = await (await get('/api/specs/coverage/?q=containerheight&kind=dp&limit=2500')).json() as typeof all;
    expect(search.total).toBeGreaterThan(0);
    expect(search.items.every(item => item.csv[2]!.toLowerCase().includes('containerheight') && item.csv[3] === 'dp')).toBe(true);
  });
  test('the Coverage tab replaces the old Compose-token page with shared M3 component figures', async () => {
    const html = await (await get('/core/design-tokens/coverage/')).text();
    expect(html).toContain('href="/core/design-tokens/coverage/" aria-current="page"');
    // The legacy API stays; this page now answers component coverage against M3, as the Overview does.
    const figures = componentTokenCoverage();
    // All export owners count, including Scroll fields without a component page.
    expect(figures.length).toBe(37);
    // An introduction instead of the heading and the two cards (the owner, 2026-12-17).
    expect(html).toContain('<p class="specs-intro">Coverage counts, for each component, how many of its M3 tokens');
    // The version it measured, as Reference says it.
    const measured = /<p class="matrix-coverage">(material \d+\.\d+\.\d+ [\s\S]*?measured \d+ \w+ \d{4})/;
    const reference = await (await get('/core/design-tokens/reference/')).text();
    expect(measured.exec(html)?.[1]).toBeDefined();
    expect(measured.exec(html)?.[1]).toBe(measured.exec(reference)?.[1]!);
    expect(html).not.toContain('matrix-impl-card');
    expect(html).toContain('matrix--component-coverage matrix--scripted');
    expect(html).toContain(`of ${figures.length} components shown`);
    expect(html).not.toContain('data-endpoint=');
    expect(html).not.toContain('matrix-facts');
    expect(html).not.toContain('Measures <strong>');
    expect(html).toContain('No component matches');
    expect(html.match(/class="component-coverage__row"/g)).toHaveLength(figures.length);
    for (const figure of figures) {
      if (figure.href) expect(html).toContain(`href="${figure.href}"`);
      else expect(html).toContain(`<span>${figure.name}</span>`);
      const impls = isComposeShown() ? (['material', 'compose'] as const) : (['material'] as const);
      for (const id of impls) {
        const counts = figure[id];
        expect(counts.valued).toBe(figure.owned.filter(t => ['match', 'measured', 'has-value', 'differs', 'has-value-different', 'drift-candidate'].includes(t.implementations?.[id]?.status ?? '')).length);
        expect(html).toContain(`${counts.valued} of ${counts.total} ${id === 'material' ? 'measured' : 'declared'}`);
      }
    }
    expect(html).toContain('class="token-search coverage-search"');
    expect(html).toContain('class="token-set coverage-sort"');
  });
});


test('coverage counts differing values and classifies from counts, not rounded percentages', () => {
  const token = (status: string): Token => ({ key: 'md.comp.test.size', components: ['test'], set: 'common', stateGroup: 'enabled', toggle: 'none', kind: 'size', value: 1, read: '', implementations: { material: { value: 1, status } } });
  expect(tokenCoverage([token('differs')], 'material')).toMatchObject({ valued: 1, differs: 1, total: 1, share: 100, state: 'full' });
  expect(tokenCoverage([token('no-value')], 'material')).toMatchObject({ valued: 0, share: 0, state: 'none' });
  const almost = [...Array.from({ length: 999 }, () => token('match')), token('not-yet-measured')];
  expect(tokenCoverage(almost, 'material')).toMatchObject({ valued: 999, total: 1000, share: 100, state: 'partial' });
});


test('accepted deviations count as accounted for in the denominator, never as measured', () => {
  const token = (status: string): Token => ({ key: 'md.comp.test.surface-tint', components: ['test'], set: 'common', stateGroup: 'enabled', toggle: 'none', kind: 'colour', value: 1, read: '', implementations: { material: { value: null, status } } });
  const coverage = tokenCoverage([token('match'), token('accepted-deviation'), token('not-applicable')], 'material');
  expect(coverage).toMatchObject({ match: 1, acceptedDeviation: 1, valued: 1, accounted: 2, total: 2, rawTotal: 3, notApplicable: 1, share: 50, state: 'partial' });
});

test('not-implemented tokens count in the denominator only, never as measured', () => {
  const token = (status: string): Token => ({ key: 'md.comp.test.size', components: ['test'], set: 'common', stateGroup: 'enabled', toggle: 'none', kind: 'size', value: 1, read: '', implementations: { material: { value: null, status } } });
  const coverage = tokenCoverage([token('match'), token('not-implemented'), token('not-applicable')], 'material');
  expect(coverage).toMatchObject({ match: 1, notImplemented: 1, notYetMeasured: 0, valued: 1, total: 2, rawTotal: 3, share: 50 });
});

test('not applicable tokens are reported outside an implementation coverage denominator', () => {
  const token: Token = { key: 'test', components: ['button'], set: 'common', stateGroup: 'enabled', toggle: 'none', kind: 'size', value: 1, read: '', implementations: { material: { value: null, status: 'not-applicable' } } };
  expect(tokenCoverage([token], 'material')).toMatchObject({ total: 0, rawTotal: 1, notApplicable: 1, valued: 0, share: 0 });
});

test("material's explicit no-value sits outside the denominator; a missing status is not yet measured", () => {
  const token = (impl: Token['implementations']): Token => ({ key: 'md.comp.test.size', components: ['test'], set: 'common', stateGroup: 'enabled', toggle: 'none', kind: 'size', value: 1, read: '', implementations: impl } as Token);
  const material = tokenCoverage([token({ material: { value: null, status: 'no-value' } }), token({}), token({ material: { value: 1, status: 'match' } })], 'material');
  expect(material).toMatchObject({ noValue: 1, notYetMeasured: 1, match: 1, total: 2, rawTotal: 3 });
  // Another implementation's no-value means not declared: it stays in.
  expect(tokenCoverage([token({ compose: { value: null, status: 'no-value' } })], 'compose')).toMatchObject({ noValue: 0, total: 1 });
});
