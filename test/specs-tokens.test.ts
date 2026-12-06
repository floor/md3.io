import { afterEach, describe, expect, test } from 'bun:test';
import { componentTokens } from '../src/server/specs-tokens';
import { specsComponent } from '../src/server/specs';

// The M3 token tables show on next.md3.io only (MD3_PREVIEW=next); md3.io keeps its matrix rows.
const saved = { preview: process.env.MD3_PREVIEW, dev: process.env.MD3_LIVE_RELOAD_PORT };
afterEach(() => {
  for (const [key, value] of [['MD3_PREVIEW', saved.preview], ['MD3_LIVE_RELOAD_PORT', saved.dev]] as const) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});

describe('Specs token tables behind the preview flag', () => {
  test('md3.io keeps the matrix rows', () => {
    delete process.env.MD3_PREVIEW; delete process.env.MD3_LIVE_RELOAD_PORT;
    expect(componentTokens('menu')).toBeNull();
    const page = specsComponent('menu')!;
    expect(page.html).not.toContain('class="token-table"');
    expect(page.html).toContain('class="matrix-rows"');
  });

  test('next.md3.io shows the token table from the kept exports', () => {
    process.env.MD3_PREVIEW = 'next'; delete process.env.MD3_LIVE_RELOAD_PORT;
    const menu = componentTokens('menu')!;
    expect(menu.tokens.length).toBeGreaterThan(200);
    // A token shared by two exports counts once.
    expect(new Set(menu.tokens.map(t => t.key)).size).toBe(menu.tokens.length);
    const page = specsComponent('menu')!;
    expect(page.html).toContain('class="token-table"');
    expect(page.html).not.toContain('class="matrix-rows"');
  });

  test('a colour cell names its role and paints it from the theme', () => {
    process.env.MD3_PREVIEW = 'next'; delete process.env.MD3_LIVE_RELOAD_PORT;
    const html = specsComponent('button')!.html;
    expect(html).toMatch(/class="token-swatch" data-role="primary" style="--swatch:var\(--mtrl-sys-color-primary, #[0-9A-Fa-f]{6}\)"/);
    expect(html).not.toMatch(/data-role="surface-tint"/);
  });
});
