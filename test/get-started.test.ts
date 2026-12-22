import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { getStartedSections, START_GUIDES } from '../src/server/get-started';
import { sitemapPages, structuredData } from '../src/server/seo';
import { searchSite } from '../src/server/search';
import { llmsFullTxt, llmsTxt } from '../src/server/markdown-docs';

const html = async (path: string) => (await handleRequest(new Request(`http://md3.test${path}`))).text();
describe('Get started without a drawer', () => {
  test('the long page has all five sections, still server-rendered art and one link per card', async () => {
    const page = await html('/get-started/');
    expect(page).toContain('<h1>Get started</h1>');
    expect(page).not.toContain('id="section-index"');
    expect(page).not.toContain('Get started links');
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
  test('the rail links to the overview, with no hover drawer data for it', async () => {
    const page = await html('/');
    expect(page).toContain('href="/get-started/"');
    const sections = JSON.parse(/id="site-rail-sections">([^<]+)/.exec(page)![1]!);
    expect(sections['/get-started/']).toBeUndefined();
    expect(sections['/develop/']).toBeDefined();
  });
  test('guide URLs, full headers and return links remain; their pager runs from Home through the pages to Develop', async () => {
    const order = ['/get-started/', ...START_GUIDES.map(slug => `/get-started/${slug}/`)];
    // As the rail reads (the owner, 2026-12-22): Home before, the Develop overview after.
    const chain = ['/', ...order, '/develop/'];
    for (const [index, path] of order.entries()) {
      const page = await html(path);
      expect(page).not.toContain('id="section-index"');
      expect(page).toContain(`href="${chain[index + 2]}" rel="next"`);
      expect(page).toContain(`href="${chain[index]}" rel="prev"`);
      if (index) {
        expect(page).toContain('<header class="page-hero">');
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
