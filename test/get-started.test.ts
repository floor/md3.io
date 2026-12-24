import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { getStartedSections } from '../src/server/get-started';
import { startOrder } from '../src/server/content';
import { sitemapPages, structuredData } from '../src/server/seo';
import { searchSite } from '../src/server/search';
import { llmsFullTxt, llmsTxt } from '../src/server/markdown-docs';

const html = async (path: string) => (await handleRequest(new Request(`http://md3.test${path}`))).text();
// Get started holds the guides for a project since Develop left the rail (the owner, 2026-12-22), so it has a drawer.
describe('Get started and its guides', () => {
  test('the long page has all five sections, still server-rendered art and one link per card', async () => {
    const page = await html('/get-started/');
    expect(page).toContain('<h1>Get started</h1>');
    expect(page).toContain('Get started links');
    expect(page.match(/class="start-section"/g)?.length).toBe(5);
    expect(page.match(/class="start-card__badge"/g)?.length).toBe(page.match(/class="doc-card start-card"/g)?.length);
    expect(page.match(/class="mtrl-pattern__waves"/g)?.length).toBe(6);
    expect(page.match(/class="doc-card start-card"/g)?.length).toBe(5 + getStartedSections.reduce((n, section) => n + section.cards.length, 0));
    for (const section of getStartedSections) for (const card of section.cards) {
      expect(page).toContain(`href="${card.href}"`);
      expect((await handleRequest(new Request(`http://md3.test${card.href}`))).status).toBe(200);
    }
    for (const manager of ['npm', 'bun', 'pnpm', 'yarn']) expect(page).toContain(`data-package-manager="${manager}"`);
  });
  test('the rail links to the overview, with its drawer for hover', async () => {
    const page = await html('/');
    expect(page).toContain('href="/get-started/"');
    const sections = JSON.parse(/id="site-rail-sections">([^<]+)/.exec(page)![1]!);
    expect(sections['/get-started/'].label).toBe('Get started links');
    expect(sections['/core/']).toBeDefined();
  });
  test('guide URLs, headers and return links remain; their pager runs from Home through the pages to Core', async () => {
    const order = ['/get-started/', ...startOrder.map(item => item.href)];
    // As the rail reads (the owner, 2026-12-22): Home before, the Core overview after.
    const chain = ['/', ...order, '/core/'];
    for (const [index, path] of order.entries()) {
      const page = await html(path);
      expect(page).toContain(`href="${chain[index + 2]}" rel="next"`);
      expect(page).toContain(`href="${chain[index]}" rel="prev"`);
      if (index) {
        expect(page).toContain('<header class="page-hero');
        expect(page).toContain('href="/get-started/"');
      }
    }
  });
  test('search, sitemap, breadcrumb, markdown and llms expose the new page', async () => {
    expect(sitemapPages().some(page => page.path === '/get-started/')).toBe(true);
    expect(searchSite('Get started').some(result => result.url === '/get-started/' && result.section === 'Get started')).toBe(true);
    expect(JSON.stringify(structuredData('/get-started/installation/', 'Installation', '', 'Get started'))).toContain('https://md3.io/get-started/');
    const twin = await handleRequest(new Request('http://md3.test/get-started.md'));
    expect(twin.headers.get('Content-Type')).toContain('text/markdown');
    const markdown = await twin.text();
    for (const section of getStartedSections) expect(markdown).toContain(`## ${section.title}`);
    expect(llmsTxt()).toContain('/get-started.md');
    expect(llmsFullTxt()).toContain('# Get started\n');
  });
});
