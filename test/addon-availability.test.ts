import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { handleRequest } from '../server';
import { addonSlugs, isAddon } from '../src/shared/addons';
import { checkOptionalAddon, isOptionalAddonAvailable } from '../src/shared/addon-availability';
import { isComponent } from '../src/shared/components';
import { docSlugs } from '../src/server/content';
import { elementMeta } from '../src/server/elements-meta';
import { searchSite } from '../src/server/search';
import { sitemapPages } from '../src/server/seo';
import { componentSize } from '../src/server/sizes';

const get = (path: string) => handleRequest(new Request(`http://localhost${path}`));

describe('optional add-on availability guard', () => {
  test('detects presence and absence of optional add-on entries in a package directory', () => {
    const dir = mkdtempSync(join(tmpdir(), 'md3-addon-guard-'));
    try {
      expect(checkOptionalAddon('accordion', null)).toBe(false);
      expect(checkOptionalAddon('accordion', dir)).toBe(false);
      expect(checkOptionalAddon('virtual-list', dir)).toBe(false);
      expect(checkOptionalAddon('avatar', dir)).toBe(true);

      mkdirSync(join(dir, 'dist/components/accordion'), { recursive: true });
      writeFileSync(join(dir, 'dist/components/accordion/index.mjs'), 'export {};\n');
      expect(checkOptionalAddon('accordion', dir)).toBe(true);
      expect(checkOptionalAddon('virtual-list', dir)).toBe(false);

      mkdirSync(join(dir, 'dist/components/virtual-list'), { recursive: true });
      writeFileSync(join(dir, 'dist/components/virtual-list/index.mjs'), 'export {};\n');
      expect(checkOptionalAddon('virtual-list', dir)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('matches the installed material-addons package across routes, catalog, search, sitemap and element metadata', async () => {
    const available = isOptionalAddonAvailable('accordion');
    expect(isAddon('accordion')).toBe(available);
    expect(isComponent('accordion')).toBe(available);
    expect(addonSlugs.includes('accordion')).toBe(available);
    expect(docSlugs.includes('accordion')).toBe(available);

    const overview = await get('/addons/accordion/');
    const develop = await get('/addons/accordion/develop/');
    const accessibility = await get('/addons/accordion/accessibility/');
    const playground = await get('/addons/accordion/playground/');
    const preview = await get('/preview/accordion/');
    const catalogHtml = await (await get('/addons/')).text();

    if (!available) {
      expect(overview.status).toBe(404);
      expect(develop.status).toBe(404);
      expect(accessibility.status).toBe(404);
      expect(playground.status).toBe(404);
      expect(preview.status).toBe(404);
      expect(catalogHtml).not.toContain('href="/addons/accordion/"');
      expect(elementMeta('accordion')).toBeNull();
      expect(searchSite('createAccordion').some(result => result.url.includes('/addons/accordion/'))).toBe(false);
      expect(sitemapPages().some(page => page.path.includes('/addons/accordion/'))).toBe(false);
    } else {
      expect(overview.status).toBe(200);
      expect(develop.status).toBe(200);
      expect(accessibility.status).toBe(200);
      expect(playground.status).toBe(200);
      expect(preview.status).toBe(200);
      const overviewHtml = await overview.text();
      expect(overviewHtml).toContain('Accordion');
      expect(overviewHtml).toContain('no component-level conformance claim');
      expect(overviewHtml).toContain('9a47dd80e43e79d46268ca84adec6bbb232e7bf8/src/components/accordion/README.md');
      expect(overviewHtml).toContain('<m-accordion-list');
      expect(componentSize('accordion')?.addons).toBe('3.3.0');
      const developHtml = await develop.text();
      expect(developHtml).toContain('material-addons/components/accordion');
      expect(developHtml).toContain('m-accordion-list');
      const accessibilityHtml = await accessibility.text();
      expect(accessibilityHtml).toContain('aria-expanded');
      expect(accessibilityHtml).toContain('role=&quot;table&quot;');
      expect(catalogHtml).toContain('href="/addons/accordion/"');
      expect(elementMeta('accordion')).toMatchObject({
        name: 'accordion-list',
        library: 'material-addons',
        entry: 'accordion',
        adapters: false,
      });
    }
  });
});
