import { describe, expect, test } from 'bun:test';
import { drawPatterns } from '../src/server/pattern-render';

describe('pattern tiles drawn on the server', () => {
  test('a 2D tile gets its drawing as its first child, the same on every render', () => {
    const page = '<div class="mtrl-pattern" aria-hidden="true" data-shape="arrows" data-palette="a"></div>';
    const drawn = drawPatterns(page);
    expect(drawn).toStartWith('<div class="mtrl-pattern" aria-hidden="true" data-shape="arrows" data-palette="a"><svg');
    expect(drawn).toContain('class="mtrl-pattern__svg"');
    expect(drawPatterns(page)).toBe(drawn);
  });

  test('each family: layers, M3 Design, M3 shapes; a 3D tile stays empty for the browser', () => {
    expect(drawPatterns('<div class="mtrl-pattern" data-shape="dunes"></div>')).toContain('class="mtrl-pattern__waves"');
    expect(drawPatterns('<div class="mtrl-pattern" data-shape="stroke"></div>')).toContain('<circle');
    expect(drawPatterns('<div class="mtrl-pattern" data-shape="shapes" data-layout="tiles"></div>')).toContain('var(--mtrl-sys-color-');
    expect(drawPatterns('<div class="mtrl-pattern" data-shape="veils"></div>')).toBe('<div class="mtrl-pattern" data-shape="veils"></div>');
  });

  test('a drawn tile, a post header with its own art and escaped markup in a code view', () => {
    const drawn = drawPatterns('<div class="mtrl-pattern" data-shape="meet"></div>');
    expect(drawPatterns(drawn)).toBe(drawn);
    expect(drawPatterns('<div class="mtrl-pattern blog-hero__art" data-shape="stroke"><div class="art"></div></div>')).toMatch(/^<div class="mtrl-pattern blog-hero__art" data-shape="stroke"><svg[^]*<\/svg><div class="art"><\/div><\/div>$/);
    const code = '&lt;div class=&quot;mtrl-pattern&quot; data-shape=&quot;arrows&quot;&gt;&lt;/div&gt;';
    expect(drawPatterns(code)).toBe(code);
  });

  test("a gallery's tile is left to the browser's canvas", () => {
    const tile = '<div class="mtrl-pattern pattern-art" aria-hidden="true" data-shape="arrows"></div>';
    expect(drawPatterns(tile)).toBe(tile);
  });

  test('the palettes follow the mode in CSS: a fixed role and its mirror tone', () => {
    const drawn = drawPatterns('<div class="mtrl-pattern" data-shape="meet" data-palette="a"></div>');
    expect(drawn).toContain('calc(var(--mtrl-pattern-light, 0) * 100%)');
    expect(drawn).toContain('var(--mtrl-sys-color-on-primary-fixed-variant, var(--mtrl-sys-color-primary))');
  });
});
