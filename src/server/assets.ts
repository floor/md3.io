// Content-hashed asset names, and the two cache lifetimes the site serves.
// scripts/write-asset-manifest.ts writes dist/asset-manifest.json: each logical
// path the templates use (`/dist/site.js`) maps to the hashed file the HTML
// should reference (`/dist/site.<hash>.js`). The server never invents a hash.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { THEME_STYLES } from '../shared/theme-choice';

const root = resolve(import.meta.dir, '../..');

/** These stock palettes are served exactly as published, including their contrast sheets. */
const stockThemeSheets = new Set(THEME_STYLES.flatMap(style =>
  ['', '-contrast'].map(suffix => `/dist/material/themes/${style.id}${suffix}.css`)));
export const isStockThemeSheet = (urlPath: string): boolean => stockThemeSheets.has(urlPath);

/** A year, and the browser may not revalidate. Only for a URL whose name is the content. */
export const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';
/** One day, for stable unhashed assets (brand mark alias, playground SVGs, unhashed material CSS). */
export const DAY_CACHE = 'public, max-age=86400';
/**
 * HTML, and the unhashed asset paths a page cached before hashed names still
 * requests. Sixty seconds fresh, then ten minutes stale while the next copy loads.
 */
export const SHORT_CACHE = 'public, max-age=60, stale-while-revalidate=600';

/** Ten hex digits of sha256, the suffix scripts/write-asset-manifest.ts and scripts/build-photos.ts append. */
export const CONTENT_HASH = /\.[a-f0-9]{10}\.(?:js|css|svg|avif|webp|jpg)$/;
/** Bun names a split chunk `chunk-<hash>.js`. That name is already the content. */
export const CHUNK_HASH = /(?:^|\/)chunk-[0-9a-z]+\.js$/;

/**
 * True when this request URL is safe to cache for a year.
 * `/dist/mtrl/…` is the old tree (see server.ts): it always takes the short cache,
 * even when the file it aliases has a hash in its name.
 */
/** material's element stylesheets, copied into a folder named for their content (scripts/build.ts). */
export const ELEMENT_CSS = /^\/dist\/element-css\/[a-f0-9]{10}\//;
export function isImmutableAsset(urlPath: string): boolean {
  if (urlPath.startsWith('/dist/mtrl/')) return false;
  return urlPath.startsWith('/fonts/') || CONTENT_HASH.test(urlPath) || CHUNK_HASH.test(urlPath) || ELEMENT_CSS.test(urlPath);
}

export function loadAssetManifest(): Record<string, string> {
  const file = resolve(root, 'dist/asset-manifest.json');
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
}
