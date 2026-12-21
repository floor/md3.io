import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { bundleCss, minifyCss } from '../src/server/css';

const at = (css: string, needle: string) => {
  const index = css.indexOf(needle);
  expect(css, needle).toContain(needle);
  return index;
};

describe('stylesheets', () => {
  test('minifying keeps strings, calc, and font sources, and drops comments', () => {
    const ui = minifyCss(readFileSync(resolve(import.meta.dir, '../styles/ui.css'), 'utf8'));
    expect(ui).not.toContain('/*');
    expect(ui).toContain('.ui-card');
    expect(ui).toContain("viewBox='0 0 24 24'");
    expect(minifyCss(readFileSync(resolve(import.meta.dir, '../styles/site.css'), 'utf8'))).toContain("content:''");
    const search = minifyCss(readFileSync(resolve(import.meta.dir, '../styles/search.css'), 'utf8'));
    // `.search-overlay .search-overlay__place` is a descendant. Dropping the space would match nothing.
    expect(search).toContain('.search-overlay .search-overlay__place{');
    const shell = minifyCss(readFileSync(resolve(import.meta.dir, '../styles/shell.css'), 'utf8'));
    expect(shell).toContain('calc(100vh - var(--header-height))');
    const syntax = minifyCss(readFileSync(resolve(import.meta.dir, '../styles/syntax.css'), 'utf8'));
    expect(syntax).toContain('[data-theme-mode="light"] .hljs{');
    // The space is the descendant combinator. `.item:is(button)` would match the item itself.
    const list = minifyCss(readFileSync(resolve(import.meta.dir, '../node_modules/material/dist/styles/list.css'), 'utf8'));
    expect(list).toContain('.mtrl-list__item :is(button');
    const site = minifyCss(readFileSync(resolve(import.meta.dir, '../styles/site.css'), 'utf8'));
    expect(site).toContain('@media (width < 600px)');
    const playground = minifyCss(readFileSync(resolve(import.meta.dir, '../styles/playground-material.css'), 'utf8'));
    expect(playground).toContain('(min-width:840px) and (min-height:860px)');
    const preview = minifyCss(readFileSync(resolve(import.meta.dir, '../styles/preview.css'), 'utf8'));
    expect(preview).toContain('#stage> :is(.mtrl-switch,.mtrl-slider,.mtrl-text-field,.mtrl-select,.mtrl-search)');
    const tokens = minifyCss(readFileSync(resolve(import.meta.dir, '../styles/tokens.css'), 'utf8'));
    expect(tokens).toContain('url("/fonts/GoogleSans-latin-wght.woff2") format("woff2")');
    const base = readFileSync(resolve(import.meta.dir, '../node_modules/material/dist/styles/base.css'), 'utf8');
    const min = minifyCss(base);
    expect(min.split('{').length).toBe(min.split('}').length);
    expect(min).toContain('@layer');
  });

  test('each page bundle is that page\'s old links, in that order, minified', () => {
    const home = bundleCss('home');
    expect(home).not.toMatch(/\/\*(?!\!)/);
    const order = ['Google Sans', '.skip-link', '.ui-btn', '.doc-install', '.hljs-keyword', '.hero__tagline', '.header__mark', '.header__search'];
    order.reduce((prev, needle) => { const index = at(home, needle); expect(index).toBeGreaterThan(prev); return index; }, -1);
    // The home's Expressive cards are the catalog's live cards (catalog.css), after the site's sheets. The rule itself:
    // site.css names `.catalog-visual--pattern` (the pattern gallery's playground), earlier in the bundle.
    expect(at(home, '.catalog-visual{')).toBeGreaterThan(at(home, '.header__search'));

    const page = bundleCss('page');
    expect(page).toContain('.header__search');
    expect(page).toContain('.site-drawer::part(sheet)');
    expect(page).not.toContain('.mtrl-drawer__item{display:flex');
    expect(page).not.toContain('Roboto-latin-wght.woff2');
    // .hero__tagline also lives in site.css. .home-hero__visual is homepage.css only.
    expect(page).not.toContain('.home-hero__visual');
    expect(home).toContain('.home-hero__visual');

    const catalog = bundleCss('catalog');
    // "Roboto" also appears in the token font stack. The self-hosted file is roboto.css only.
    const catalogOrder = ['.site-drawer::part(sheet)', '.header__search', 'Roboto-latin-wght.woff2', 'm-button:not(:defined)', '.catalog-visual{'];
    catalogOrder.reduce((prev, needle) => { const index = at(catalog, needle); expect(index).toBeGreaterThan(prev); return index; }, -1);
    expect(catalog).not.toContain('.home-hero__visual');

    const styles = bundleCss('styles');
    expect(at(styles, '.header__search')).toBeLessThan(at(styles, '.styles-page'));
    expect(styles).not.toContain('Roboto-latin-wght.woff2');
    expect(styles).not.toContain('.catalog-visual{');
    expect(styles.split('{').length).toBe(styles.split('}').length);
  });
});
