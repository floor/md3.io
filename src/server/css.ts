// One minified stylesheet per page type. The lists are the <link> order in
// shells/base.eta: a page gets exactly the files it used to request, in that order.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { docsFigureCss } from './docs-figures';
import { materialTokens } from './playground-panel';

const root = resolve(import.meta.dir, '../..');
const style = (name: string) => resolve(root, 'styles', `${name}.css`);
// mtrl-ripple: material's ripple, from its base sheet, once for every page (mtrlRipple).
const shell = ['tokens', 'shell', 'navigation', 'ui', 'content', 'syntax', 'mtrl-ripple'] as const;
// The overview cards' actions are material's buttons (links with its button classes).
// mtrl:tooltip: the playgrounds' option buttons have a tooltip under them (features.ts withOptions).
const catalog = [...shell, 'site', 'component:navigation-tabs', 'search', 'roboto', 'component-list', 'preupgrade', 'catalog', 'mtrl:button', 'mtrl:icon-button', 'mtrl:tooltip'] as const;
// A component page's hero shows its overview card's scene: the catalog's pre-upgrade and
// visual rules come too.
const materialPanel = [...shell, 'site', 'component:navigation-tabs', 'search', 'roboto', 'component-list', 'playground-material', 'preupgrade', 'catalog', 'component-pages', 'scaffold-screens', 'mtrl:icon-button', 'mtrl:menu', 'component:playground', 'mtrl:tooltip'] as const;

// The home page's own elements, and the drawer a phone's menu button opens: material's pre-upgrade rules for these only
// (test/css.test.ts holds the list against the page). Every element's together are 57 KB, for a page that waits for its sheet.
export const homeElements = ['button', 'button-group', 'card', 'drawer', 'fab-menu', 'icon-button', 'loading-indicator', 'navigation-rail', 'progress', 'split-button', 'toolbar', 'tooltip', 'top-app-bar'] as const;

export const stylesheetBundles = {
  'docs-figures': ['mtrl-tokens', 'roboto', 'mtrl:menu', 'component:playground', 'docs-figures', 'mtrl:tooltip'],
  // homepage.css sits between syntax.css and site.css, as the home page's links did.
  // The home's calls to action are material's buttons (links with its button classes). A code
  // block's copy button is material's icon button, made by the page's script (src/client/site).
  // The Expressive carousel's cards are the catalog's (catalog.css, their live visuals).
  home: [...shell, 'homepage', 'site', 'component:navigation-tabs', 'search', ...homeElements.map(name => `preupgrade:${name}` as const), 'catalog', 'mtrl:button', 'mtrl:icon-button', 'mtrl:card'],
  // Docs, a component playground, and every other page: the shell, without the homepage.
  'get-started': [...shell, 'site', 'component:navigation-tabs', 'search', 'preupgrade', 'get-started', 'mtrl:card', 'mtrl:icon-button', 'mtrl:menu'],
  page: [...shell, 'site', 'component:navigation-tabs', 'search', 'mtrl:icon-button'],
  // The device stage's Overview (src/client/device-stage): a component tab's sheets, with the stage's. Its screens are
  // the page's, as a component page's figures are: the elements' pre-upgrade rules and the content's.
  'device-stage': [...shell, 'site', 'component:navigation-tabs', 'search', 'roboto', 'preupgrade', 'catalog', 'component-pages', 'scaffold-screens', 'mtrl:button', 'mtrl:icon-button', 'mtrl:menu', 'component:playground', 'mtrl:tooltip', 'device-stage'],
  // A device stage's window (src/server/device-stage.ts): an app of its own, so material's base sheet with its resets
  // and body styles, its type, the elements' pre-upgrade rules, and the app's content.
  'device-frame': ['mtrl:base', 'mtrl:typography', 'roboto', 'preupgrade', 'scaffold-screens', 'device-frame'],
  // The specs matrix (src/server/specs.ts).
  specs: [...shell, 'site', 'component:navigation-tabs', 'search', 'roboto', 'preupgrade', 'catalog', 'component-pages', 'scaffold-screens', 'mtrl:button', 'mtrl:icon-button', 'vlist', 'specs'],
  'material-panel': materialPanel,
  'addon-panel': [...materialPanel, 'mtrl:list', 'addons:styles'],
  // With the device stage's sheet: a playground's figure can be a stage (src/client/playground/schema.ts, stage),
  // its mode and settings in material's toolbar.
  'component-tab': [...shell, 'site', 'component:navigation-tabs', 'search', 'roboto', 'preupgrade', 'catalog', 'component-pages', 'scaffold-screens', 'mtrl:button', 'mtrl:icon-button', 'mtrl:menu', 'mtrl:toolbar', 'component:playground', 'mtrl:tooltip', 'device-stage'],
  // The layout builder's page (src/server/builder.ts): a component tab's sheets, with the builder's.
  builder: [...shell, 'site', 'component:navigation-tabs', 'search', 'roboto', 'preupgrade', 'catalog', 'component-pages', 'scaffold-screens', 'mtrl:button', 'mtrl:icon-button', 'mtrl:menu', 'mtrl:toolbar', 'component:playground', 'mtrl:tooltip', 'device-stage', 'component:playground-builder'],
  // An add-on's Overview, Develop and Accessibility: a component tab's sheets, with the add-ons' own.
  'addon-tab': [...shell, 'site', 'component:navigation-tabs', 'search', 'roboto', 'preupgrade', 'catalog', 'component-pages', 'scaffold-screens', 'mtrl:button', 'mtrl:icon-button', 'mtrl:menu', 'mtrl:list', 'component:playground', 'addons:styles', 'mtrl:tooltip'],
  // A component's specs matrix: the component pages' layout, with the matrix's sheet.
  'specs-tab': [...shell, 'site', 'component:navigation-tabs', 'search', 'roboto', 'preupgrade', 'catalog', 'component-pages', 'scaffold-screens', 'mtrl:button', 'mtrl:icon-button', 'mtrl:menu', 'mtrl:toolbar', 'component:playground', 'specs', 'mtrl:tooltip', 'device-stage'],
  // Add-on visuals that use factories need their light-DOM styles.
  catalog,
  'addons-catalog': [...catalog, 'mtrl:button', 'mtrl:text-field', 'mtrl:listbox', 'mtrl:list', 'addons:styles'],
  // Examples add the device chooser's Material button group and frame styles.
  styles: [...shell, 'site', 'component:navigation-tabs', 'search', 'styles-pages'],
  // A pattern's page: the Styles pages' sheet and its playground's (playground), with the icon buttons,
  // menus and tooltips of its corners and controls. Not docs-figures: it has no catalog figures, so no catalog.js.
  patterns: [...shell, 'site', 'component:navigation-tabs', 'search', 'styles-pages', 'roboto', 'mtrl:icon-button', 'mtrl:menu', 'mtrl:tooltip', 'component:playground'],
  // Colour Lab's real components, with colour scoped to its preview stage.
  'colour-lab': [...shell, 'site', 'component:navigation-tabs', 'search', 'roboto', 'mtrl-tokens', 'mtrl:button', 'mtrl:icon-button', 'mtrl:fab', 'mtrl:card', 'mtrl:text-field', 'mtrl:checkbox', 'mtrl:radios', 'mtrl:switch', 'mtrl:slider', 'mtrl:chips', 'mtrl:badge', 'colour-lab'],
  // The Themes app: the Styles sheet, mtrl's type and shape tokens and ripple, the mtrl
  // components it is built from, then its own sheet.
  themes: [...shell, 'site', 'component:navigation-tabs', 'search', 'roboto', 'styles-pages', 'mtrl-tokens', 'mtrl:text-field', 'mtrl:menu', 'mtrl:select', 'mtrl:top-app-bar', 'mtrl:button', 'mtrl:icon-button', 'mtrl:button-group', 'mtrl:snackbar', 'mtrl:tooltip', 'theme-app'],
} as const;

export type StylesheetBundle = keyof typeof stylesheetBundles;

/**
 * mtrl's system tokens other than colour (type scale, shape), its ripple, and its
 * button and list resets, from base.css: without base.css itself, whose page resets and
 * body styles are for an mtrl app, not a page of this site. The resets stay in mtrl's
 * base layer, scoped to the embedded apps and the popups they put on <body>. Colour comes
 * from the theme the app shows.
 */
/** material's ripple alone (its container, its wave, the keyframes and the reduced-motion rule), from base.css. */
export function mtrlRipple(css = readFileSync(resolve(root, 'node_modules/material/dist/styles/base.css'), 'utf8')): string {
  const start = css.indexOf('.mtrl-ripple{');
  const end = css.indexOf('}}', css.indexOf('@keyframes mtrl-ripple-expand')) + 2;
  const reduced = css.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\.mtrl-ripple-wave\.active\{[^}]*\}\s*\.mtrl-ripple-wave\{[^}]*\}\}/)?.[0] ?? '';
  if (start < 0 || end < 2) throw new Error('mtrl base.css: ripple not found');
  return `${css.slice(start, end)}\n${reduced}`;
}

export function mtrlTokens(css = readFileSync(resolve(root, 'node_modules/material/dist/styles/base.css'), 'utf8')): string {
  const start = css.indexOf(':root{--mtrl-ref-typeface');
  const ripple = css.indexOf('.mtrl-ripple{');
  const rippleEnd = css.indexOf('}}', css.indexOf('@keyframes mtrl-ripple-expand')) + 2;
  const resets = [...css.matchAll(/(?<=[}])(button|ul,ol)(\{[^}]*\})/g)].map(([, selector, body]) => `:where(.theme-app,.colour-lab-stage,.mtrl-menu,.mtrl-snackbar) :is(${selector})${body}`);
  if (start < 0 || ripple < 0 || rippleEnd < 2 || resets.length !== 2) throw new Error('mtrl base.css: tokens, ripple or resets not found');
  return `${css.slice(start, css.indexOf('}', start) + 1)}\n${css.slice(ripple, rippleEnd)}\n@layer mtrl.base{${resets.join('')}}`;
}

const fileFor = (name: string) => name === 'preupgrade'
  ? resolve(root, 'node_modules/material/dist/elements/preupgrade.css')
  : name.startsWith('preupgrade:') ? resolve(root, 'node_modules/material/dist/elements/preupgrade', `${name.slice(11)}.css`)
  : name.startsWith('mtrl:') ? resolve(root, 'node_modules/material/dist/styles', `${name.slice(5)}.css`)
  : name === 'vlist' ? resolve(root, 'node_modules/vlist/dist/vlist.css')
  : name === 'addons:styles' ? resolve(root, 'node_modules/material-addons/dist/styles.css')
  : name === 'component:playground' ? resolve(root, 'src/client/playground', 'playground.css')
  : name === 'component:playground-builder' ? resolve(root, 'src/client/playground/builder', 'builder.css')
  : name === 'component:navigation-tabs' ? resolve(root, 'src/client/site/navigation-tabs', 'navigation-tabs.css')
  : name === 'component:code-copy' ? resolve(root, 'src/client/site/code-copy', 'code-copy.css')
  : name.startsWith('component:') ? resolve(root, 'src/client/components', name.slice(10), `${name.slice(10)}.css`)
  : style(name);

type Token = { kind: 'raw' | 'string' | 'space' | 'keep'; value: string };

/** Tokens of a stylesheet. Strings stay intact; comments are dropped, except `/*!` licenses. */
function tokenize(css: string): Token[] {
  const tokens: Token[] = [];
  let raw = '';
  const flush = () => { if (raw) { tokens.push({ kind: 'raw', value: raw }); raw = ''; } };
  for (let i = 0; i < css.length;) {
    const c = css[i]!;
    if (c === '/' && css[i + 1] === '*') {
      flush();
      const end = css.indexOf('*/', i + 2);
      const comment = end < 0 ? css.slice(i) : css.slice(i, end + 2);
      if (comment.startsWith('/*!')) tokens.push({ kind: 'keep', value: comment });
      i = end < 0 ? css.length : end + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      flush();
      let j = i + 1;
      while (j < css.length) {
        if (css[j] === '\\') { j += 2; continue; }
        if (css[j] === c) { j++; break; }
        j++;
      }
      tokens.push({ kind: 'string', value: css.slice(i, j) });
      i = j;
      continue;
    }
    if (c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f') {
      flush();
      if (tokens.at(-1)?.kind !== 'space') tokens.push({ kind: 'space', value: ' ' });
      i++;
      continue;
    }
    raw += c;
    i++;
  }
  flush();
  return tokens;
}

// A space is optional beside punctuation, and required where two tokens would
// otherwise merge (.a .b, 0 0) or where +/− would change meaning (calc).
// Space after ] stays: `[open] .dialog` is a descendant, `[open].dialog` is not.
const dropSpaceBefore = new Set('{;,)>]}'.split(''));
const dropSpaceAfter = new Set('{;,:([>}'.split(''));

function significant(tokens: Token[], index: number, direction: -1 | 1): Token | undefined {
  for (let i = index + direction; i >= 0 && i < tokens.length; i += direction) {
    const token = tokens[i]!;
    if (token.kind !== 'space') return token;
  }
  return undefined;
}

const edge = (token: Token | undefined, side: 'start' | 'end') => {
  if (!token || token.kind === 'keep') return '';
  return side === 'start' ? token.value[0] ?? '' : token.value.at(-1) ?? '';
};

function keepSpace(left: Token | undefined, right: Token | undefined): boolean {
  const a = edge(left, 'end');
  const b = edge(right, 'start');
  if (!a || !b) return false;
  // A space before : is a descendant combinator (`.item :is(button)`, `{ :hover`)
  // or the optional gap in `prop : value`. Dropping it changes the selector.
  if (b === ':') return true;
  if (dropSpaceAfter.has(a) || dropSpaceBefore.has(b)) return false;
  if (b === '!' || b === '{') return false;
  return true;
}

/** Minify CSS. Strings, including data URLs, are copied unchanged. */
export function minifyCss(css: string): string {
  const tokens = tokenize(css);
  let out = '';
  const emit = (value: string) => {
    if (value.startsWith('}') && out.endsWith(';')) out = out.slice(0, -1);
    out += value.replace(/;+(?=})/g, '');
  };
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    if (token.kind === 'space') {
      if (keepSpace(significant(tokens, i, -1), significant(tokens, i, 1))) out += ' ';
      continue;
    }
    if (token.kind === 'keep') {
      if (out && !out.endsWith(' ')) out += ' ';
      out += token.value;
      continue;
    }
    if (token.kind === 'string') { out += token.value; continue; }
    emit(token.value);
  }
  return out.trim();
}

export function bundleCss(name: StylesheetBundle): string {
  const css = stylesheetBundles[name].map(file => {
    if (file === 'docs-figures') return docsFigureCss;
    if (file === 'mtrl-tokens') return mtrlTokens();
    if (file === 'mtrl-ripple') return mtrlRipple();
    return readFileSync(fileFor(file), 'utf8');
  }).join('\n')
    // material's scoped baseline tokens for the header's buttons and a component page's
    // panel: every page has the header, so every bundle carries them, cached with the
    // sheet instead of inline in each page's HTML.
    + '\n' + materialTokens;
  return minifyCss(css);
}
