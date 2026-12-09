import { describe, expect, test } from 'bun:test';
import { cell, componentTokens, statusOf, tokenLegend, type Token } from '../src/server/specs-tokens';
import { specsComponent } from '../src/server/specs';

describe('accepted deviation tokens', () => {
  const token: Token = {
    key: 'md.comp.card.elevated.container.surface-tint-layer.color', components: ['card'], set: 'common', stateGroup: 'enabled', toggle: 'none', kind: 'colour', value: 'md.sys.color.surface-tint', read: '2026-12-09',
    implementations: {
      material: { value: null, status: 'accepted-deviation', method: 'declared', reason: 'Accepted deviation: M3 replaced the surface-tint overlay with the surface-container roles, which the library paints directly, so no separate tint layer is painted.', issue: 'floor/material#1239' },
      compose: { value: null, status: 'no-value' },
    },
  };

  test('maps to its own state, not No value', () => {
    expect(statusOf('accepted-deviation')).toBe('accepted-deviation');
    expect(statusOf('accepted-deviation')).not.toBe('no-value');
  });

  test('the detail shows the reason and links the issue, and the legend names it', () => {
    const html = cell(token, 'material', 'material', new Map());
    expect(html).toContain('Accepted deviation');
    expect(html).toContain('status-dot--accepted-deviation');
    expect(html).toContain('M3 replaced the surface-tint overlay');
    expect(html).toContain('<a class="text-link" href="https://github.com/floor/material/issues/1239">floor/material#1239</a>');
    expect(tokenLegend([token], [token])).toContain('Accepted deviation');
  });

  test('the reason does not repeat the label above it', () => {
    const html = cell(token, 'material', 'material', new Map());
    expect(html).not.toContain('Accepted deviation:');
    const shouting = { ...token, implementations: { ...token.implementations, material: { ...token.implementations.material!, reason: 'ACCEPTED DEVIATION: the same reason.' } } };
    expect(cell(shouting, 'material', 'material', new Map())).toContain('the same reason.');
    expect(cell(shouting, 'material', 'material', new Map())).not.toContain('ACCEPTED DEVIATION:');
  });

  test('not-implemented maps to its own labelled state, not to not-yet-measured', () => {
    expect(statusOf('not-implemented')).toBe('not-implemented');
    expect(statusOf('not-implemented')).not.toBe('not-yet-measured');
    const missing: Token = { ...token, implementations: { material: { value: null, status: 'not-implemented' } } };
    const html = cell(missing, 'material', 'material', new Map());
    expect(html).toContain('status-dot--not-implemented');
    expect(html).toContain('Not implemented');
    expect(tokenLegend([missing], [missing])).toContain('Not implemented');
  });
});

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
