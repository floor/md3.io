import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateTokenExport } from '../src/server/specs-live';
import { componentTokens, isComposeShown, tokenCoverage } from '../src/server/specs-tokens';
import { componentTokenCoverage, specsIndex, specsCoverage } from '../src/server/specs';

const dir = new URL('../data/specs/m3-tokens/', import.meta.url);
const read = (file: string) => JSON.parse(readFileSync(new URL(file, dir), 'utf8'));

describe('the material v3.19.0 owned-keys token export', () => {
  test('vendors the complete supplied snapshot unchanged', () => {
    const files = readdirSync(dir).filter(name => name.endsWith('.json')).sort();
    expect(files).toHaveLength(39);
    const family = files.filter(name => name.endsWith('-family.json'));
    expect(family).toHaveLength(37);
    const hash = createHash('sha256');
    for (const file of family) hash.update(readFileSync(new URL(file, dir)));
    expect(hash.digest('hex')).toBe('e9bf8fa6784bea32b851cd445aa7123bf2ba28fe796e8c208a91f551e9167de1');
    expect(files).not.toContain('select-family.json');
    expect(files).not.toContain('bottom-app-bar-family.json');
    expect(files).not.toContain('buttons-family-all.json');
    const { head, tokens } = validateTokenExport(fileURLToPath(dir));
    expect(head.material).toEqual({ branch: 'v3.19.0', version: '3.19.0', commit: '81d113e8d03522b8d5450deb2b4858e430fec1ae' });
    expect(head.files.map(file => file.name).sort()).toEqual(files.filter(name => name !== 'head.json'));
    expect(tokens).toBe(4933);
    const totals = read('totals.json');
    expect(totals.material.commit).toBe('81d113e8d03522b8d5450deb2b4858e430fec1ae');
    expect(totals.totals).toEqual({
      match: 3816, candidate: 134, differs: 53, notYetMeasured: 0, notMeasurable: 87,
      notImplemented: 416, acceptedDeviation: 32, measured: 4003, denominator: 4538,
      excludedNotApplicable: 142, excludedNoValue: 51,
    });
    expect(Object.keys(totals.families)).toHaveLength(37);
    expect(totals.families['split-button']).toMatchObject({ denominator: 61, measured: 61, match: 61 });
  });
  test('reads every Buttons token and its implementation from the single family export', () => {
    const active = read('buttons-family.json');
    expect(active.activeTokens).toBe(362);
    expect(active.materialRef).toBe('v3.19.0');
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
      total: 4538, valued: 4003, match: 3816, candidate: 134, differs: 53,
      notYetMeasured: 0, notMeasurable: 87, notApplicable: 142, noValue: 51, acceptedDeviation: 32, notImplemented: 416,
    });
    expect(figures.reduce((n, f) => n + f.material.total, 0)).toBe(4538);
    const html = specsIndex([]).html;
    expect(html).toContain('3,848 <span>of 4,538</span>');
    expect(html).toContain('4,003 measured');
    for (const text of ['3,816 match', '53 differ', '134 unconfirmed', '87 not measurable', '142 not applicable', '51 no value', '32 accepted', '416 not implemented']) expect(html).toContain(text);
    expect(html).not.toMatch(/\d unmeasured\b/);
    const coverage = specsCoverage().html;
    expect(coverage).toContain('of 37 components shown');
    expect(coverage).toContain('<a href="/components/scroll-fields/specs/">Scroll fields</a>');
  });
});


test('Overview legends use each actual strip mark once and explain different applicability scopes', () => {
  const html = specsIndex([{ id: 'actions', name: 'Actions', items: [{ slug: 'button' }] }]).html;
  const legend = html.match(/<div class="matrix-legend">([\s\S]*?)<\/ul><\/div>/)![1]!;
  const marks = (text: string) => [...text.matchAll(/matrix-tick--([^" ]+)/g)].map(match => match[1]!);
  const stripMarks = [...html.matchAll(/<span class="matrix-strip"[^>]*>([\s\S]*?)<\/span>/g)].flatMap(match => marks(match[1]!));
  expect(new Set(marks(legend))).toEqual(new Set(stripMarks));
  expect(marks(legend).length).toBe(new Set(marks(legend)).size);
  expect(legend).not.toContain('status-dot');
  expect(legend).not.toContain('not measured or declared yet');
  if (isComposeShown()) {
    expect(legend).toContain('Not declared');
    // Compose counts the same unique M3 tokens as material (the owner, 2026-12-10); a declared value not compared is its own count.
    expect(html).toContain('835 <span>of 4,538</span>');
    expect(html).toContain('1,225 declared');
    expect(html).not.toContain('excluded by material');
    expect(html).toContain('355 not compared');
  } else {
    expect(html).not.toContain('Compose');
  }
  expect(html).toContain('53 differ');
});
