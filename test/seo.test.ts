import { createHash } from 'node:crypto';
import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { handleRequest } from '../server';
import { docHref, docSlugs } from '../src/server/content';
import { componentSlugs } from '../src/shared/components';
import { addonSlugs, playgroundHref } from '../src/shared/addons';
import { stylePages } from '../src/server/styles';
import { mtrlVersion } from '../src/server/tokens';
import { gitDates, jsonForScript } from '../src/server/seo';
import { addonsPublic, blogPublic, isHiddenComponent, isListedAddon, playgroundPublic, stylesPublic } from '../src/shared/visibility';
import { blogHref, blogPosts } from '../src/server/blog';


const get = (path: string) => handleRequest(new Request(`http://localhost${path}`));
const SHARE_ALT = 'material: Material 3 Expressive, today. One library, every stack. Small and ultra fast by design. Maintained by teams of AI agents.';
const shareFile = readFileSync(join(import.meta.dir, '../public/og-image.png'));
const shareVersion = createHash('sha256').update(shareFile).digest('hex').slice(0, 8);
const shareImage = `https://md3.io/og-image.png?v=${shareVersion}`;
const jsonLd = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]!));

describe('sitemap and robots', () => {
  test('the sitemap lists every public page once, with a lastmod, and nothing internal', async () => {
    const response = await get('/sitemap.xml');
    expect(response.headers.get('Content-Type')).toContain('application/xml');
    const xml = await response.text();
    const paths = [...xml.matchAll(/<loc>https:\/\/md3\.io([^<]*)<\/loc>/g)].map(match => match[1]!);
    // Hidden sections (src/shared/visibility.ts) are left out of the sitemap.
    const expected = ['/', '/get-started/', '/components/', ...(addonsPublic ? ['/addons/'] : []), '/core/', '/styles/', '/privacy/', '/credits/',
      ...[...componentSlugs.filter(slug => !isHiddenComponent(slug)), ...(addonsPublic ? addonSlugs.filter(isListedAddon) : [])].map(playgroundHref), ...(playgroundPublic ? componentSlugs.map(slug => `/components/${slug}/playground/`) : []), ...docSlugs.map(docHref).filter(href => addonsPublic || !href.startsWith('/addons/')),
      '/core/design-tokens/', '/core/design-tokens/reference/', '/core/design-tokens/coverage/',
      ...(stylesPublic ? stylePages.map(page => page.href) : []), ...(blogPublic ? ['/blog/', ...blogPosts.map(blogHref)] : [])];
    expect([...paths].sort()).toEqual([...new Set(expected)].sort());
    expect(paths.filter(path => /^\/(preview|api)\/|\/frame\//.test(path))).toEqual([]);
    expect([...xml.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].every(match => /^\d{4}-\d{2}-\d{2}$/.test(match[1]!))).toBe(true);
    expect(xml.match(/<lastmod>/g)!.length).toBe(paths.length);
  });
  test('a page\'s lastmod is its source file\'s last commit, and no git means no dates, not an error', async () => {
    const dates = await gitDates();
    const xml = await (await get('/sitemap.xml')).text();
    expect(xml).toContain(`<loc>https://md3.io/components/button/develop/</loc><lastmod>${dates.get('docs/components/button.md')}</lastmod>`);
    expect((await gitDates(mkdtempSync(join(tmpdir(), 'md3-seo-')))).size).toBe(0);
  });
  test('robots.txt allows everything and names the sitemap; the internal routes answer noindex', async () => {
    // Nothing is blocked: the internal routes answer noindex, which a crawler must fetch to see.
    expect(await (await get('/robots.txt')).text()).toBe('User-agent: *\nAllow: /\n\nSitemap: https://md3.io/sitemap.xml\n');
    for (const path of ['/preview/button/', '/api/search?q=button']) expect((await get(path)).headers.get('X-Robots-Tag'), path).toBe('noindex');
  });
});

describe('page head', () => {
  test('a documentation page has its canonical, preview, icon and theme tags', async () => {
    const html = await (await get('/components/button/develop/')).text();
    for (const tag of [
      '<link rel="canonical" href="https://md3.io/components/button/develop/" />',
      '<meta property="og:url" content="https://md3.io/components/button/develop/" />',
      '<meta property="og:site_name" content="md3.io" />',
      `<meta property="og:image" content="${shareImage}" />`,
      '<meta property="og:image:width" content="1280" />',
      '<meta property="og:image:height" content="640" />',
      `<meta property="og:image:alt" content="${SHARE_ALT}" />`,
      '<meta name="twitter:card" content="summary_large_image" />',
      `<meta name="twitter:image" content="${shareImage}" />`,
      `<meta name="twitter:image:alt" content="${SHARE_ALT}" />`,
      '<meta name="twitter:title" content="Buttons API and examples – Material Design 3" />',
      '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />',
      '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
      '<meta name="theme-color" content="#0c0c10" media="(prefers-color-scheme: dark)" />',
    ]) expect(html).toContain(tag);
  });
  test('the home page, the catalog and a component use the fingerprinted share image', async () => {
    for (const path of ['/', '/components/', '/components/button/']) {
      const html = await (await get(path)).text();
      expect(html, path).toContain(`<meta property="og:image" content="${shareImage}" />`);
      expect(html, path).toContain(`<meta name="twitter:image" content="${shareImage}" />`);
      expect(html, path).toContain(`<meta property="og:image:alt" content="${SHARE_ALT}" />`);
      expect(html, path).toContain(`<meta name="twitter:image:alt" content="${SHARE_ALT}" />`);
    }
  });
  test('a front matter description replaces the summary as the meta description', async () => {
    const html = await (await get('/core/architecture/')).text();
    expect(html).toContain('<meta name="description" content="How the material library is built in layers');
  });
});

describe('structured data', () => {
  test('the home page describes mtrl and the site, with the search /?q= opens', async () => {
    const [app, site] = jsonLd(await (await get('/')).text());
    expect(app).toMatchObject({ '@type': 'SoftwareApplication', name: 'material', softwareVersion: mtrlVersion, codeRepository: 'https://github.com/floor/material', license: 'https://opensource.org/licenses/MIT', url: 'https://md3.io' });
    expect(site).toMatchObject({ '@type': 'WebSite', url: 'https://md3.io', potentialAction: { '@type': 'SearchAction', target: 'https://md3.io/?q={search_term_string}' } });
  });
  test('every other page has its trail: Home, its section, the page', async () => {
    // A guide also has its TechArticle (test/guide-seo.test.ts); the trail is its BreadcrumbList.
    const trail = async (path: string) => jsonLd(await (await get(path)).text()).filter(data => data['@type'] === 'BreadcrumbList').map(data => [data['@type'], data.itemListElement.map((item: { name: string; item: string }) => `${item.name} ${item.item}`)]);
    expect(await trail('/components/button/develop/')).toEqual([['BreadcrumbList', ['Home https://md3.io/', 'Components https://md3.io/components/', 'Buttons: Develop https://md3.io/components/button/develop/']]]);
    expect(await trail('/styles/custom-properties/')).toEqual([['BreadcrumbList', ['Home https://md3.io/', 'Styles https://md3.io/styles/', 'Custom properties https://md3.io/styles/custom-properties/']]]);
    // A Core page in a group has the group between: Architecture for the factories.
    expect(await trail('/core/architecture/factory/')).toEqual([['BreadcrumbList', ['Home https://md3.io/', 'Core https://md3.io/core/', 'Architecture https://md3.io/core/architecture/', 'Factory https://md3.io/core/architecture/factory/']]]);
    // Styling's guides are Styles' CSS group, a group without a page of its own (the owner, 2026-12-23).
    expect(await trail('/styles/stylesheets/')).toEqual([['BreadcrumbList', ['Home https://md3.io/', 'Styles https://md3.io/styles/', 'Stylesheets https://md3.io/styles/stylesheets/']]]);
    expect(await trail('/components/switch/')).toEqual([['BreadcrumbList', ['Home https://md3.io/', 'Components https://md3.io/components/', 'Switch https://md3.io/components/switch/']]]);
    expect(await trail('/styles/color/')).toEqual([['BreadcrumbList', ['Home https://md3.io/', 'Styles https://md3.io/styles/', 'Color https://md3.io/styles/color/']]]);
  });
  test('no text can close the script element', () => {
    const json = jsonForScript({ name: '</script><script>alert(1)</script> & more' });
    expect(json).not.toContain('<');
    expect(JSON.parse(json).name).toBe('</script><script>alert(1)</script> & more');
  });
});

describe('internal routes, errors and images', () => {
  test('previews are not indexed; pages are', async () => {
    expect((await get('/preview/button/')).headers.get('X-Robots-Tag')).toBe('noindex');
    expect((await get('/components/button/')).headers.get('X-Robots-Tag')).toBeNull();
  });
  test('an unknown page is a 404, without structured data', async () => {
    const response = await get('/no-such-page/');
    expect(response.status).toBe(404);
    expect(jsonLd(await response.text())).toEqual([]);
  });
  test('the icons and the preview image are served, cached, at their sizes', async () => {
    for (const [path, type] of [['/favicon.ico', 'image/x-icon'], ['/favicon.svg', 'image/svg+xml'], ['/apple-touch-icon.png', 'image/png'], ['/og-image.png', 'image/png']]) {
      const response = await get(path!);
      expect([path, response.status, response.headers.get('Content-Type')]).toEqual([path, 200, type]);
      expect(response.headers.get('Cache-Control')).toContain('max-age=');
    }
    // A PNG's width and height are the IHDR chunk's first two fields.
    const size = async (path: string) => { const png = Buffer.from(await (await get(path)).arrayBuffer()); return [png.readUInt32BE(16), png.readUInt32BE(20)]; };
    expect(await size('/og-image.png')).toEqual([1280, 640]);
    const queried = await get(`/og-image.png?v=${shareVersion}`);
    expect(queried.status).toBe(200);
    expect(queried.headers.get('Content-Type')).toBe('image/png');
    expect(Buffer.compare(Buffer.from(await queried.arrayBuffer()), shareFile)).toBe(0);
    expect((await get('/og-image.png?other=1')).status).toBe(200);
    expect(await size('/apple-touch-icon.png')).toEqual([180, 180]);
    // One source: favicon.svg is the rail's Home icon as scripts/brand-images.ts drew it (the owner, 2026-12-02).
    const favicon = await (await get('/favicon.svg')).text();
    const gemPath = readFileSync(join(import.meta.dir, '../icons/gem.svg'), 'utf8').match(/<path [^>]*\/>/)![0];
    expect(favicon).toContain(gemPath);
    expect(favicon).toMatch(/^<svg [^>]*fill="#49454f"[^>]*><title>material<\/title><style>@media \(prefers-color-scheme: dark\) \{ svg \{ fill: #cac4d0 \} \}<\/style><path [^>]*\/><\/svg>\n$/);
    const manifest = JSON.parse(readFileSync(join(import.meta.dir, '../dist/asset-manifest.json'), 'utf8')) as Record<string, string>;
    const mark = manifest['/assets/brand/mark.svg']!;
    expect(mark).toMatch(/^\/dist\/brand\/mark\./);
    expect(await (await get('/')).text()).toMatch(/<span class="header__mark" aria-hidden="true"><svg [^>]*>[\s\S]*?<\/svg><\/span>material/);
    expect((await get('/assets/brand/mark.svg')).headers.get('Content-Type')).toBe('image/svg+xml');
    expect((await get(mark)).headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    const ico = Buffer.from(await (await get('/favicon.ico')).arrayBuffer());
    expect([ico.readUInt16LE(2), ico.readUInt16LE(4), ico[6], ico[22]]).toEqual([1, 2, 16, 32]);
  });
});
