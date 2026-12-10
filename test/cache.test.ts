// Hashed asset URLs resolve, and the cache headers match the two lifetimes:
// a year and immutable for a content-hashed file, the short HTML cache for HTML
// and for the stable names a previously cached page still requests.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { handleRequest } from '../server';
import { DAY_CACHE, ELEMENT_CSS, IMMUTABLE_CACHE, SHORT_CACHE } from '../src/server/assets';
import { isCacheableHtmlResponse } from '../src/server/html-cache';

const root = resolve(import.meta.dir, '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'dist/asset-manifest.json'), 'utf8')) as Record<string, string>;
const get = (path: string) => handleRequest(new Request(`http://localhost${path}`));

const pages = ['/', '/components/button/', '/develop/', '/preview/button/', '/styles/frame/'];

describe('Early Hints', () => {
  test('the HTML Link header matches the font and page-sheet preloads', async () => {
    const home = await get('/');
    const homeHtml = await home.text();
    const homeLink = home.headers.get('Link');
    expect(homeLink).toContain('</fonts/GoogleSans-latin-wght.woff2>; rel=preload; as=font; type=font/woff2; crossorigin');
    expect(homeLink).toContain('</fonts/IoskeleyMono-latin-400.woff2>; rel=preload; as=font; type=font/woff2; crossorigin');
    expect(homeLink).not.toContain('Roboto');
    const homeSheet = homeHtml.match(/href="(\/dist\/css\/home\.[a-f0-9]{10}\.css)" as="style"/)?.[1];
    expect(homeSheet).toBeTruthy();
    expect(homeLink).toContain(`<${homeSheet}>; rel=preload; as=style`);
    expect(homeLink).not.toContain('element-css');

    const button = await get('/components/button/');
    const buttonHtml = await button.text();
    expect(button.headers.get('Link')).toContain('</fonts/Roboto-latin-wght.woff2>; rel=preload; as=font; type=font/woff2; crossorigin');
    expect(buttonHtml).toContain('href="/fonts/Roboto-latin-wght.woff2" as="font"');

    const guide = await get('/develop/');
    expect(guide.headers.get('Link')).not.toContain('Roboto');
  });
});

describe('content-hashed assets', () => {
  test('every script and stylesheet in the HTML is a hashed file, and it is immutable', async () => {
    const referenced = new Set<string>();
    for (const path of pages) {
      const response = await get(path);
      expect(response.headers.get('Cache-Control'), path).toBe(SHORT_CACHE);
      const html = await response.text();
      const assets = [...html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]+\.(?:js|css))"/g)].map(match => match[1]!);
      expect(assets.length, path).toBeGreaterThan(0);
      for (const asset of assets) {
        referenced.add(asset);
        // material's element stylesheets, linked from the panel's shadow roots: the
        // folder carries the content hash (scripts/build.ts), not the file name.
        if (ELEMENT_CSS.test(asset)) continue;
        expect(asset, path).toMatch(/\.[a-f0-9]{10}\.(?:js|css)$/);
        expect(Object.values(manifest), `${path} ${asset}`).toContain(asset);
      }
    }
    for (const asset of referenced) {
      const response = await get(asset);
      expect([asset, response.status]).toEqual([asset, 200]);
      expect(response.headers.get('Cache-Control'), asset).toBe(IMMUTABLE_CACHE);
      const file = resolve(root, asset.slice(1));
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(readFileSync(file));
    }
  });

  test('the stable names and the old /dist/mtrl/ tree answer with the short cache', async () => {
    const stable = ['/dist/site.js', '/dist/css/page.css', '/dist/playground.js', '/dist/material/themes/baseline.css', '/styles/preview.css'];
    for (const path of stable) {
      const response = await get(path);
      expect([path, response.status]).toEqual([path, 200]);
      expect(response.headers.get('Cache-Control'), path).toBe(SHORT_CACHE);
    }
    const current = await get('/dist/material/themes/baseline.css');
    const legacy = await get('/dist/mtrl/themes/baseline.css');
    expect(legacy.status).toBe(200);
    expect(legacy.headers.get('Cache-Control')).toBe(SHORT_CACHE);
    expect(await legacy.text()).toBe(await current.text());
    // A query left over from the previous scheme does not make the stable name immutable.
    expect((await get('/dist/site.js?v=musffol1')).headers.get('Cache-Control')).toBe(SHORT_CACHE);
  });

  test('stable unhashed brand mark, playground SVGs and material styles get one-day cache, and search dialog uses hashed stylesheet', async () => {
    for (const path of ['/assets/brand/mark.svg', '/assets/playground/landscape-1.svg', '/dist/material/styles/search.css']) {
      const response = await get(path);
      expect([path, response.status]).toEqual([path, 200]);
      expect(response.headers.get('Cache-Control'), path).toBe(DAY_CACHE);
    }
    const home = await (await get('/')).text();
    const match = home.match(/id="search-dialog"[^>]*data-styles="([^"]+)"/);
    expect(match?.[1]).toMatch(/^\/dist\/material\/styles\/search\.[a-f0-9]{10}\.css$/);
    const hashedSearch = await get(match![1]!);
    expect(hashedSearch.status).toBe(200);
    expect(hashedSearch.headers.get('Cache-Control')).toBe(IMMUTABLE_CACHE);
  });
});

describe('error pages', () => {
  test('a 404 page answers no-store and is not stored in the HTML cache', async () => {
    const missing = await get('/components/not-a-thing/');
    expect(missing.status).toBe(404);
    expect(missing.headers.get('Cache-Control')).toBe('no-store');
    expect(isCacheableHtmlResponse(missing)).toBe(false);
  });

  test('a 200 page keeps the short cache and a component slug redirect stays 301', async () => {
    const ok = await get('/components/button/');
    expect(ok.status).toBe(200);
    expect(ok.headers.get('Cache-Control')).toBe(SHORT_CACHE);
    const moved = await get('/components/top-app-bar/');
    expect(moved.status).toBe(301);
    expect(moved.headers.get('Location')).toBe('/components/app-bar/');
  });
});
