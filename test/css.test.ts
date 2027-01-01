import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { handleRequest } from '../server';
import { bundleCss, homeElements, minifyCss, stylesheetBundles } from '../src/server/css';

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

  const html = async (path: string) => (await handleRequest(new Request(`http://md3.test${path}`))).text();
  // `bun run dev` shows more than the published site (src/shared/visibility.ts, read at start): a process of its own.
  const devHtml = (paths: readonly string[]): string[] => {
    const code = `const { handleRequest } = await import('./server'); const out = []; for (const path of ${JSON.stringify(paths)}) out.push(await (await handleRequest(new Request('http://md3.test' + path))).text()); await Bun.write(Bun.stdout, '\\n@@pages' + JSON.stringify(out)); process.exit(0);`;
    const run = Bun.spawnSync([process.execPath, '-e', code], { cwd: resolve(import.meta.dir, '..'), env: { ...process.env, MD3_LIVE_RELOAD_PORT: '4301' } });
    const pages = run.stdout.toString().split('\n@@pages')[1];
    if (!pages) throw new Error(`the development pages did not render (exit ${run.exitCode}): ${run.stderr.toString().slice(-600)}`);
    return JSON.parse(pages) as string[];
  };

  test('every tab of a component has the device stage its header stands in', () => {
    for (const name of ['component-tab', 'specs-tab'] as const) expect(stylesheetBundles[name] as readonly string[], name).toContain('device-stage');
  });

  test('the home page carries the pre-upgrade rules of its own elements, and no others', async () => {
    // A document's rules do not reach into shadow roots: only what stands in the page counts.
    let page = await html('/'), before = '';
    while (page !== before) { before = page; page = page.replace(/<template\b[^>]*>(?:(?!<template\b)[\s\S])*?<\/template>/g, ''); }
    const folder = resolve(import.meta.dir, '../node_modules/material/dist/elements/preupgrade');
    const used = [...new Set([...page.matchAll(/<m-([a-z-]+)/g)].map(match => match[1]!))].filter(name => existsSync(resolve(folder, `${name}.css`)));
    // The drawer is made by the page's script (site-nav), on a phone's menu button.
    expect([...used, 'drawer'].sort()).toEqual([...homeElements].sort());
  });

  test('the home page can show the code of every framework, and mark its card', async () => {
    // The template writes these classes from the framework's name (homepage.eta), so no search for the class finds them.
    const page = await html('/'), home = bundleCss('home');
    const frameworks = [...new Set([...page.matchAll(/compat__snippet--([a-z]+)/g)].map(match => match[1]!))];
    expect(frameworks.length).toBe(6);
    for (const id of frameworks) for (const rule of [`.compat__snippet--${id}`, `.compat__tile--${id}::after`]) expect(home, rule).toContain(rule);
  });

  test('a page whose sheet leaves component-pages.css out uses none of its rules', async () => {
    const css = readFileSync(resolve(import.meta.dir, '../styles/component-pages.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const heads: string[] = [];
    const visit = (text: string) => {
      for (let i = 0, depth = 0, start = 0; i < text.length; i++) {
        if (text[i] === '{') depth++;
        else if (text[i] === '}' && --depth === 0) {
          const rule = text.slice(start, i + 1), head = rule.slice(0, rule.indexOf('{')).trim();
          start = i + 1;
          if (/^@(media|container|supports|layer)/.test(head)) visit(rule.slice(rule.indexOf('{') + 1, -1));
          else if (!head.startsWith('@')) heads.push(head);
        }
      }
    };
    visit(css);
    expect(heads.length).toBeGreaterThan(300);
    const split = (list: string) => { const out: string[] = []; let depth = 0, from = 0; for (let i = 0; i < list.length; i++) { if ('(['.includes(list[i]!)) depth++; else if (')]'.includes(list[i]!)) depth--; else if (list[i] === ',' && !depth) { out.push(list.slice(from, i)); from = i + 1; } } return [...out, list.slice(from)]; };
    const without = [['/', 'home'], ['/components/', 'catalog'], ['/addons/', 'addons-catalog']] as const;
    const dev = devHtml(without.map(([path]) => path));
    expect(dev[1]).toContain('component-card');
    for (const [at, [path, bundle]] of without.entries()) for (const page of [await html(path), dev[at]!]) {
      expect(stylesheetBundles[bundle] as readonly string[]).not.toContain('component-pages');
      expect(page, path).toContain(`/dist/css/${bundle}.`);
      const classes = new Set([...page.matchAll(/class="([^"]*)"/g)].flatMap(match => match[1]!.split(/\s+/)));
      // Could a selector match on this page: is each class and attribute it asks for there?
      const could = (selector: string): boolean => {
        let rest = '';
        for (let i = 0; i < selector.length;) {
          const nested = /^:(is|where|not|has)\(/.exec(selector.slice(i));
          if (!nested) { rest += selector[i++]; continue; }
          let end = i + nested[0].length, depth = 1;
          for (; depth; end++) depth += selector[end] === '(' ? 1 : selector[end] === ')' ? -1 : 0;
          if (nested[1] !== 'not' && !split(selector.slice(i + nested[0].length, end - 1)).some(could)) return false;
          i = end;
        }
        return [...rest.matchAll(/\.([A-Za-z][\w-]*)/g)].every(match => classes.has(match[1]!)) && [...rest.matchAll(/\[([a-z][\w-]*)/g)].every(match => page.includes(match[1]!));
      };
      expect(heads.filter(head => split(head).some(could)), path).toEqual([]);
    }
  }, 30_000);
});
