import { describe, expect, test } from 'bun:test';
import { componentTokens } from '../src/server/specs-tokens';
import { specsComponent } from '../src/server/specs';

// Each component with an M3 export shows its token table; one without keeps the matrix rows.
describe('Specs token tables', () => {
  test('a component with an export shows its token table', () => {
    const menu = componentTokens('menu')!;
    expect(menu.tokens.length).toBeGreaterThan(200);
    // A token shared by two exports counts once.
    expect(new Set(menu.tokens.map(t => t.key)).size).toBe(menu.tokens.length);
    const page = specsComponent('menu')!;
    expect(page.html).toContain('class="token-table"');
    expect(page.html).not.toContain('class="matrix-rows"');
  });

  test('a component with no export keeps the matrix rows', () => {
    expect(componentTokens('select')).toBeNull();
    expect(specsComponent('select')!.html).toContain('class="matrix-rows"');
  });

  test('a colour cell names its role and paints it from the theme', () => {
    const html = specsComponent('button')!.html;
    expect(html).toMatch(/class="token-swatch" data-role="primary" style="--swatch:var\(--mtrl-sys-color-primary, #[0-9A-Fa-f]{6}\);--swatch-on:var\(--mtrl-sys-color-on-primary, /);
    expect(html).toMatch(/data-role="on-primary" style="[^"]*--swatch-on:var\(--mtrl-sys-color-primary, /);
    expect(html).not.toMatch(/data-role="surface-tint"/);
    // M3's value sits on the cell: the swatch names its role, a shape names its corner inside it.
    expect(html).toMatch(/data-role="primary"[^>]*><span>primary<\/span>/);
    expect(html).toMatch(/<span class="token-shape" style="--corner:[^"]+">(full|medium|large|small|extra-small|none)<\/span>/);
    // Rows group by what they set inside a state, and the key drops the component the page names.
    expect(html).toContain('<li class="token-kind">Colour</li>');
    expect(html).toContain('<span class="token-row__key">container.color</span>');
  });
});
