import { describe, expect, test } from 'bun:test';
import { cell, componentTokens, implementationStatus, statusOf, tokenLegend, tokenOwners, tokenSets, tokenTable, type Token } from '../src/server/specs-tokens';
import { specsComponent } from '../src/server/specs';
import { components } from '../src/shared/components';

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
    expect(html).toContain('token-mark--accepted-deviation');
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
    expect(html).toContain('token-mark--not-implemented');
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

  test('select renders in the token layout using shared select sets from text-fields', () => {
    const select = componentTokens('select')!;
    expect(select).not.toBeNull();
    expect(select.tokens.length).toBeGreaterThan(200);
    expect(select.tokens.every(t => t.shared && t.owner === 'text-fields')).toBe(true);
    expect(tokenSets(select.tokens)).toEqual(['colour:select, filled', 'colour:select, outlined']);
    const page = specsComponent('select')!;
    expect(page.html).toContain('class="token-table"');
    expect(page.html).toContain('Tokens &amp; specs');
    expect(page.html).toContain(`${select.tokens.length} shared with Text fields`);
    expect(page.html).toContain(`>${select.tokens.length}<`);
    expect(page.html).not.toContain('class="matrix-rows"');
  });

  test('every component specs page renders the token layout (no legacy property matrix fallback)', () => {
    const slugs = Object.keys(components).filter(slug => specsComponent(slug) !== null);
    expect(slugs).toContain('select');
    expect(slugs.length).toBeGreaterThanOrEqual(38);
    for (const slug of slugs) {
      const page = specsComponent(slug)!;
      expect(page.html).toContain('class="token-table"');
      expect(page.html).toContain('Tokens &amp; specs');
      expect(page.html).not.toContain('class="matrix-rows"');
    }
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

  test('every component tab: folder counts sum to each set total and measured toggle labels and matches the active set', () => {
    const m = (tag: string, attrs: Record<string, string | number | boolean | undefined>, children = '') =>
      `<m-${tag}${Object.entries(attrs).map(([k, v]) => v === true ? ` ${k}` : v === false || v === undefined ? '' : ` ${k}="${String(v)}"`).join('')}>${children}</m-${tag}>`;

    for (const id of tokenOwners()) {
      const own = componentTokens(id)!;
      const html = tokenTable(id, own.tokens, m, '', own.roles, own.unmapped);
      const sets = tokenSets(own.tokens);
      const isMeasured = (t: Token) => ['match', 'differs', 'candidate'].includes(implementationStatus(t, 'material'));

      // Toolbar toggle shows "<N> measured" (never a bare number) matching the first (selected) set.
      const firstSetMeasured = own.tokens.filter(t => t.set === sets[0] && isMeasured(t)).length;
      const toggleMatch = html.match(/class="token-measured"[^>]*>([^<]+)<\/m-button>/);
      expect(toggleMatch?.[1]).toBe(`${firstSetMeasured} measured`);

      // Each rendered set section's folder counts sum to the set's token count, and data-measured-count matches its measured rows.
      const sections = [...html.matchAll(/<section class="token-set-body" data-set="([^"]+)" data-measured-count="(\d+)"[^>]*>([\s\S]*?)<\/section>/g)];
      expect(sections).toHaveLength(sets.length);
      for (const [, setName, measuredAttr, body] of sections) {
        const setTokens = own.tokens.filter(t => t.set === setName);
        const expectedMeasured = setTokens.filter(isMeasured).length;
        expect(Number(measuredAttr)).toBe(expectedMeasured);
        const folderCounts = [...body!.matchAll(/<span class="token-group__count">(\d+)<\/span>/g)].map(match => Number(match[1]));
        expect(folderCounts.reduce((a, b) => a + b, 0)).toBe(setTokens.length);
        const measuredRows = (body!.match(/ data-measured\b/g) ?? []).length;
        expect(measuredRows).toBe(expectedMeasured);
      }
    }

    // Spot-check Badge: Common has 13 rows and 12 measured -> toolbar says "12 measured" beside "Enabled" 13.
    const badgeHtml = specsComponent('badge')!.html;
    expect(badgeHtml).toContain('>12 measured<');
  });
});
