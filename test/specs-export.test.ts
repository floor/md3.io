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
    expect(tokenCoverage(tokens, 'material')).toMatchObject({ rawTotal: 4722, total: 4599, valued: 2545, match: 2394, candidate: 110, differs: 41, notYetMeasured: 2016, notMeasurable: 38, notApplicable: 123 });
    expect(figures.reduce((n,f) => n + f.material.total,0)).toBe(4599);
    const html = specsIndex([]).html;
    expect(html).toContain('2,545 <span>of 4,599</span>');
    expect(html).toContain('2,394 of 2,545 measured match, 41 drift');
    for (const text of ['110 generated, not yet confirmed', '2,016 not yet measured', '38 not measurable', '123 not applicable']) expect(html).toContain(text);
    const coverage = specsCoverage().html;
    expect(coverage).toContain('of 37 components shown');
    expect(coverage).toContain('<span>Scroll fields</span>');
    expect(coverage).not.toContain('href="/components/scroll-fields/specs/"');
  });
});
