// How the elements get their shadow-root styles, for every server-rendered element (the
// playground panel, the install blocks). Its own module, with its own root, so content.ts can
// use it without the playground panel's imports, which import content.ts.
import { readFileSync } from 'node:fs';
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
export const renderStyles = elementCssBase ? { styles: 'link', cssBase: elementCssBase } as const : { styles: 'inline' } as const;
