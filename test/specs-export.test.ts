import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateTokenExport } from '../src/server/specs-live';
import { componentTokens, isComposeShown, tokenCoverage } from '../src/server/specs-tokens';
import { componentTokenCoverage, specsIndex, specsCoverage } from '../src/server/specs';

const dir = new URL('../data/specs/m3-tokens/', import.meta.url);
const read = (file: string) => JSON.parse(readFileSync(new URL(file, dir), 'utf8'));

describe('the material v3.20.0 owned-keys token export', () => {
  test('vendors the complete supplied snapshot unchanged', () => {
    const files = readdirSync(dir).filter(name => name.endsWith('.json')).sort();
    expect(files).toHaveLength(39);
    const family = files.filter(name => name.endsWith('-family.json'));
    expect(family).toHaveLength(37);
    const hash = createHash('sha256');
    for (const file of family) hash.update(readFileSync(new URL(file, dir)));
    expect(hash.digest('hex')).toBe('4e612311c5eb286dc46e27365958a174a17c982c9c9ba3f9e43a68be9fb51b52');
    expect(files).not.toContain('select-family.json');
    expect(files).not.toContain('bottom-app-bar-family.json');
    expect(files).not.toContain('buttons-family-all.json');
    const { head, tokens } = validateTokenExport(fileURLToPath(dir));
    expect(head.material).toEqual({ branch: 'v3.20.0', version: '3.20.0', commit: 'f6f3728ebeb8171d2bc7eb3ba1959993f13c8caf' });
    expect(head.files.map(file => file.name).sort()).toEqual(files.filter(name => name !== 'head.json'));
    expect(tokens).toBe(4933);
    const totals = read('totals.json');
    expect(totals.material.commit).toBe('f6f3728ebeb8171d2bc7eb3ba1959993f13c8caf');
    expect(totals.totals).toEqual({
      match: 4200, candidate: 68, differs: 12, notYetMeasured: 1, notMeasurable: 90,
      notImplemented: 130, acceptedDeviation: 34, measured: 4280, denominator: 4535,
      excludedNotApplicable: 142, excludedNoValue: 54,
    });
    expect(Object.keys(totals.families)).toHaveLength(37);
    expect(totals.families['split-button']).toMatchObject({ denominator: 61, measured: 61, match: 61 });
  });
  test('reads every Buttons token and its implementation from the single family export', () => {
    const active = read('buttons-family.json');
    expect(active.activeTokens).toBe(362);
    expect(active.materialRef).toBe('v3.20.0');
    const buttons = componentTokens('button')!;
    expect(new Set(buttons.tokens.map(t => t.key))).toEqual(new Set(active.tokens.map((token: { key: string }) => token.key)));
    expect(buttons.tokens).toHaveLength(362);
    for (const token of active.tokens) expect(buttons.tokens.find(t => t.key === token.key)?.implementations).toEqual(token.implementations);
  });
  test('counts owned keys per family and matches unique-key totals in the headline', () => {
    const figures = componentTokenCoverage();
    const owned = figures.flatMap(figure => figure.owned);
    expect(figures).toHaveLength(37);
    expect(new Set(owned.map(t => t.key)).size).toBe(owned.length);
    expect(tokenCoverage(owned, 'material')).toMatchObject({
      total: 4535, valued: 4280, match: 4200, candidate: 68, differs: 12,
      notYetMeasured: 1, notMeasurable: 90, notApplicable: 142, noValue: 54, acceptedDeviation: 34, notImplemented: 130,
    });
    expect(figures.reduce((n, f) => n + f.material.total, 0)).toBe(4535);
    const html = specsIndex([]).html;
    // The Overview's status table (the owner, 2026-12-16): each status's count, groups that add up to the total, and
    // the tokens outside it in a Not counted group.
    const row = (label: string, count: string) => expect(html).toMatch(new RegExp(`<span(?: class="token-(?:group|row)__name")?>${label}</span><span class="specs-status__num">${count}</span>`));
    for (const [label, count] of [['Conform', '4,234'], ['Match', '4,200'], ['Accepted deviation', '34'], ['Not conforming yet', '210'], ['Differs', '12'], ['Unconfirmed', '68'], ['Not implemented', '130'],
      ['Not measured', '91'], ['Not measured yet', '1'], ['Not measurable', '90'], ['Total', '4,535'], ['Not counted', '196'], ['Not applicable to material', '142'], ['No value in the spec', '54']] as const) row(label, count);
    expect(html).toContain('value="93"');
    const coverage = specsCoverage().html;
    expect(coverage).toContain('of 37 components shown');
    expect(coverage).toContain('<a href="/components/scroll-fields/specs/">Scroll fields</a>');
  });
});


test('the Overview keeps the summary and the Methodology; Compose stays off it while hidden', () => {
  // The component cards and their strip legend left the Overview (the owner, 2026-12-17); each component's figures
  // are on Coverage and its own Specs tab.
  const html = specsIndex([{ id: 'actions', name: 'Actions', items: [{ slug: 'button' }] }]).html;
  expect(html).not.toContain('class="matrix-strip"');
  expect(html).not.toContain('<div class="matrix-legend">');
  for (const id of ['specs-overview', 'specs-methodology', 'specs-method-sources', 'specs-method-statuses', 'specs-method-teams', 'specs-method-ci']) expect(html).toContain(`id="${id}"`);
  if (!isComposeShown()) expect(html).not.toContain('Compose');
  expect(html).toMatch(/<span class="token-row__name">Differs<\/span><span class="specs-status__num">12<\/span>/);
});
