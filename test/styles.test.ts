import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { themes } from '../src/shared/button';
import { baseline, shapeScale, shapeUsage, themeBase } from '../src/server/tokens';
import { M3_CORNER_SCALE, M3_SHAPE_COUNT } from '../src/shared/m3-shape';
import * as shapes from 'material/core/shapes';
import { STEP_COMPONENTS, shapeExport } from '../src/server/shape-page';
import { SHAPE_NAMES } from '../src/shared/shape-library';
import { stylesPublic } from '../src/shared/visibility';

const get = (path: string) => handleRequest(new Request(`http://localhost${path}`));

describe('Styles pages', () => {
  for (const [path, heading] of [['/styles/workbench/', 'Styles'], ['/styles/color/', 'Color'], ['/styles/typography/', 'Typography']] as const) {
    test(`${path} renders with Styles active in the nav and the sidebar`, async () => {
      const response = await get(path);
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain(`<h1>${heading}</h1>`);
      if (stylesPublic) expect(html).toContain(`<a class="site-nav-link" href="/styles/" aria-current="location">`);
      else expect(html).toContain('<meta name="robots" content="noindex" />');
      expect(html).toMatch(new RegExp(`<a(?=[^>]*part="item")(?=[^>]*href="${path}")(?=[^>]*aria-current="page")[^>]*>`));
      expect(html).toMatch(/\/dist\/css\/styles\.[a-f0-9]{10}\.css/);
      expect(html).not.toContain('/styles/styles-pages.css');
      expect(html).not.toContain('/styles/roboto.css');
      // mtrl's base.css would restyle the site: the Styles pages never load it.
      expect(html).not.toContain('material/styles/base.css');
      // The live preview and its frame are gone (the owner, 2026-12-22).
      expect(html).not.toContain('id="styles-preview"');
      expect(html).not.toContain('/styles/frame/');
      // A page with theme controls has the store's base values and one status region; the workbench, the export.
      if (path !== '/styles/typography/') {
        expect(html.match(/id="styles-status"/g)?.length).toBe(1);
        const base = JSON.parse(/<script type="application\/json" id="theme-base">([\s\S]*?)<\/script>/.exec(html)![1]!);
        expect(base).toEqual(JSON.parse(JSON.stringify(themeBase)));
      }
      expect(html.includes('id="styles-export"')).toBe(path === '/styles/workbench/');
    });
  }
  test('the overview lists the coming pages as disabled cards, and Shape as a page', async () => {
    const html = await (await get('/styles/workbench/')).text();
    for (const name of ['Elevation', 'Motion', 'States', 'Icons']) expect(html).toContain(`<h3>${name}</h3>`);
    expect(html.match(/aria-disabled="true"/g)?.length).toBe(4);
    expect(html).toContain('<a class="styles-card ui-card ui-card--interactive" href="/styles/shape/">');
    expect(html).toContain('id="styles-summary"');
  });
  test('every Styles page in the drawer ends with a previous and a next link, as the components', async () => {
    // The public drawer, and the review drawer the hidden pages show when Styles is not public.
    const drawers = (await (await get('/styles/')).text()) + (await (await get('/styles/shape/')).text());
    const hrefs = [...new Set([...drawers.matchAll(/href="(\/styles\/[a-z0-9/-]*)"/g)].map(match => match[1]!))];
    expect(hrefs).toContain('/styles/shape/principles/');
    for (const href of hrefs) {
      const html = await (await get(href)).text();
      expect(html, href).toMatch(/<nav class="page-nav"[^>]*>.*rel="prev".*rel="next".*<\/nav>/s);
    }
  });

  test('Shape is an overview and four pages of tiles, with no preview', async () => {
    const overview = await (await get('/styles/shape/')).text();
    for (const slug of ['principles', 'corner-radius-scale', 'library', 'morph']) {
      expect(overview).toContain(`href="/styles/shape/${slug}/"`);
      const response = await get(`/styles/shape/${slug}/`);
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain('class="shape-tile"');
      expect(html).not.toContain('id="styles-preview"');
    }
    expect(overview).not.toContain('id="styles-preview"');
    expect(overview).toContain('<h1>Shape</h1>');
    expect(overview).toMatch(/<a(?=[^>]*part="item")(?=[^>]*href="\/styles\/shape\/")(?=[^>]*aria-current="page")[^>]*>/);
    expect(overview).toContain('href="https://m3.material.io/styles/shape/overview-principles"');
    expect((await get('/styles/shape/nope/')).status).toBe(404);
    // Every M3 step is drawn with its own token, and material ships them all.
    const scale = await (await get('/styles/shape/corner-radius-scale/')).text();
    expect(Object.keys(shapeScale).filter(step => !M3_CORNER_SCALE.some(entry => entry.step === step))).toEqual([]);
    // Each with material's value behind its token: the site does not define the tokens, so a bare var() would draw a square.
    for (const { step } of M3_CORNER_SCALE) expect(scale).toContain(step === 'none' ? 'style="border-radius:0"' : `style="border-radius:var(--mtrl-sys-shape-corner-${step}, ${Math.min(shapeScale[step]!, 9999)}px)"`);
    // The library: every shape material ships, which is all of M3's.
    const library = await (await get('/styles/shape/library/')).text();
    expect(SHAPE_NAMES.length).toBe(M3_SHAPE_COUNT);
    // Each tile names the shape's own export, and that export exists.
    for (const name of SHAPE_NAMES) {
      expect(typeof (shapes as Record<string, unknown>)[shapeExport(name)]).toBe('function');
      expect(library).toContain(`<code>${shapeExport(name)}()</code>`);
    }
    // In use: shows both the tree-shaking polygonClip(shapeArch()) form and shapeClip('arch').
    expect(library).toContain('<code>polygonClip(shapeArch())</code>');
    expect(library).toContain("<code>shapeClip('arch')</code>");
    expect(library).toContain(`style="clip-path:${shapes.polygonClip(shapes.shapeArch())}"`);
  });
  test('every component shown under a step reads that step in its material stylesheet', () => {
    for (const { step, component } of STEP_COMPONENTS) expect(shapeUsage[step]).toContain(component);
  });
  test('the preview frame is gone', async () => {
    expect((await get('/styles/frame/')).status).toBe(404);
  });
  test('the shape page is in the sitemap and the sidebar', async () => {
    expect((await (await get('/sitemap.xml')).text()).includes('<loc>https://md3.io/styles/shape/</loc>')).toBe(stylesPublic);
    expect(await (await get('/styles/color/')).text()).toMatch(/<a[^>]*part="item"[^>]*href="\/styles\/shape\//);
  });
  test('Styles is not active on other sections, and the stylesheet stays off them', async () => {
    const html = await (await get('/components/')).text();
    expect(html).not.toMatch(/<a class="site-nav-link" href="\/styles\/" aria-current=/);
    expect(html).not.toContain('styles-pages.css');
  });
  test('the color page embeds every theme as JSON, with `<` escaped', async () => {
    const html = await (await get('/styles/color/')).text();
    const json = /<script type="application\/json" id="color-tokens">([\s\S]*?)<\/script>/.exec(html)![1]!;
    const data = JSON.parse(json) as { themes: Record<string, { light: Record<string, unknown>; dark: Record<string, unknown> }> };
    expect(Object.keys(data.themes)).toEqual([...themes]);
    expect(data.themes.baseline!.light.primary).toBe(baseline.light.get('primary')!);
    expect(json).not.toContain('<');
    expect(html).toContain('data-copy="var(--mtrl-sys-color-primary-container)"');
  });
  test('the typography page: the 15 roles and the font weights as material cards, in the document layout', async () => {
    const html = await (await get('/styles/typography/')).text();
    expect(html).toContain('class="page-hero page-hero--small"');
    expect(html.match(/<m-card[^>]*class="type-card"/g)?.length).toBe(15 + (html.match(/<code>\.mtrl-font-/g)?.length ?? 0));
    expect(html).toContain('<code>.mtrl-display-large</code>');
    // Where mtrl uses a role, read from its component styles, linked to the component
    expect(html).toMatch(/<h3>Label large<\/h3>[\s\S]*?Used by [^<]*<a href="\/components\/button\/">Buttons<\/a>/);
    expect(html).toContain('<code>.mtrl-font-bold</code>');
    for (const id of ['display-headline-and-title', 'body-and-label', 'font-weights']) expect(html).toContain(`href="#${id}"`);
  });
});
