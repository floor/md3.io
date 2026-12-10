import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { componentTokens, tokenCoverage } from '../src/server/specs-tokens';
import { componentTokenCoverage, specsIndex, specsCoverage } from '../src/server/specs';

const dir = new URL('../data/specs/m3-tokens/', import.meta.url);
const read = (file: string) => JSON.parse(readFileSync(new URL(file, dir), 'utf8'));

describe('the corrected b5f454dca token export', () => {
  test('vendors the complete supplied snapshot unchanged', () => {
    const files = readdirSync(dir).filter(name => name.endsWith('.json')).sort();
    expect(files).toHaveLength(40);
    const family = files.filter(name => name.endsWith('-family.json'));
    expect(family).toHaveLength(39);
    const hash = createHash('sha256');
    for (const file of family) hash.update(readFileSync(new URL(file, dir)));
    expect(hash.digest('hex')).toBe('cfc3af6da384fab23560fa9668fb0c34385d7d75b88f5e69ff226307e2a59a70');
    expect(read('select-family.json').tokens).toHaveLength(0);
    expect(read('bottom-app-bar-family.json').tokens).toHaveLength(0);
  });
  test('keeps the active Buttons export and every Buttons token from the combined family', () => {
    const active = read('buttons-family.json'), all = read('buttons-family-all.json');
    expect(active.activeTokens).toBe(358);
    expect(active.materialRef).toBe('b5f454dca');
    expect(all.tokens).toHaveLength(1269);
    const buttons = componentTokens('button')!;
    const expected = new Set([...all.tokens, ...active.tokens].filter(t => t.component === 'buttons' || t.components?.includes('buttons')).map(t => t.key));
    expect(new Set(buttons.tokens.map(t => t.key))).toEqual(expected);
    expect(buttons.tokens).toHaveLength(358);
    for (const token of active.tokens) expect(buttons.tokens.find(t => t.key === token.key)?.implementations).toEqual(token.implementations);
  });
  test('headlines count each component/key once, excluding not-applicable values from coverage', () => {
    const figures = componentTokenCoverage();
    const tokens = figures.flatMap(figure => figure.own.tokens);
    expect(figures).toHaveLength(37);
    expect(new Set(figures.flatMap(figure => figure.own.tokens.map(t => `${figure.id}:${t.key}`))).size).toBe(4722);
    // An explicit material no-value (39 here) sits outside the denominator, like not-applicable (2026-12-10).
    expect(tokenCoverage(tokens, 'material')).toMatchObject({ rawTotal: 4722, total: 4560, valued: 2545, match: 2394, candidate: 110, differs: 41, notYetMeasured: 1977, notMeasurable: 38, notApplicable: 123, noValue: 39 });
    expect(figures.reduce((n,f) => n + f.material.total,0)).toBe(4560);
    const html = specsIndex([]).html;
    // The headline counts each M3 key once, as the live totals do (2026-12-10): the 202 rows of a key listed under two
    // components count once, while each component keeps its own rows above.
    expect(html).toContain('2,450 <span>of 4,358</span>');
    for (const text of ['2,308 match', '41 differ', '101 unconfirmed', '1,870 unmeasured', '38 not measurable', '123 not applicable', '39 no value']) expect(html).toContain(text);
    const coverage = specsCoverage().html;
    expect(coverage).toContain('of 37 components shown');
    expect(coverage).toContain('<span>Scroll fields</span>');
    expect(coverage).not.toContain('href="/components/scroll-fields/specs/"');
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
  expect(legend).toContain('Not declared');
  // Compose counts the same unique M3 tokens as material (the owner, 2026-12-10); a declared value not compared is its own count.
  expect(html).toContain('1,437 <span>of 4,358</span>');
  expect(html).not.toContain('excluded by material');
  expect(html).toContain('375 not compared');
  expect(html).toContain('41 differ');
});
