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
    // M3's value carries its chain for the table's tooltip: the system token, then what it comes to.
    expect(html).toMatch(/class="token-value token-value--shape" tabindex="0" data-tip="md\.sys\.shape\.corner\.[a-z-]+ → [a-z-]+"/);
    expect(html).toContain('class="token-tip"');
  });
});
