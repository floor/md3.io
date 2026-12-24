// How the elements get their shadow-root styles, for every server-rendered element (the
// playground panel, the install blocks). Its own module, with its own root, so content.ts can
// use it without the playground panel's imports, which import content.ts.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Link mode (material/ssr) points each shadow root at the shared copy the build writes
 * (dist/element-css/<hash>/), cached for a year; inline mode copies each component's whole
 * stylesheet into every element, which took the Button page from ~23 KB to ~202 KB of HTML.
 * Inline stays as the fallback when the build has not written the copy.
 */
export const elementCssBase: string | null = (() => {
  try { return JSON.parse(readFileSync(resolve(import.meta.dir, '../../dist/element-css/base.json'), 'utf8')).base; }
  catch { return null; }
})();
/**
 * Link mode also needs a URL for the rules a scaffold generates (a layout given as data, widths, named pane-top bars):
 * material renders them as a stylesheet of their own and throws without one (LAYOUT.md, linked server rendering).
 * Each is written once to dist/scaffold-css/, named by its scope and content, so the static route serves it with the
 * year-long cache, and a page cached before a restart still finds it.
 */
const scaffoldCss = resolve(import.meta.dir, '../../dist/scaffold-css');
const published = new Set<string>();
export function scaffoldStylesheetUrl(css: string, scope: 'page' | 'shadow'): string {
  const name = `${scope}.${createHash('sha256').update(css).digest('hex').slice(0, 10)}.css`;
  if (!published.has(name)) {
    const file = resolve(scaffoldCss, name);
    if (!existsSync(file)) { mkdirSync(scaffoldCss, { recursive: true }); writeFileSync(file, css); }
    published.add(name);
  }
  return `/dist/scaffold-css/${name}`;
}
export const renderStyles = elementCssBase ? { styles: 'link', cssBase: elementCssBase, scaffoldStylesheetUrl } as const : { styles: 'inline' } as const;
/** The same, for renderScaffold, whose option is named stylesheetUrl. */
export const scaffoldStyles = elementCssBase ? { styles: 'link', cssBase: elementCssBase, stylesheetUrl: scaffoldStylesheetUrl } as const : { styles: 'inline' } as const;
