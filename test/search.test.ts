import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { isStylesGuide, renderDocument } from '../src/server/content';
import { SECTIONS, nameForms, searchSite, textSnippet, tokenize } from '../src/server/search';
import { componentSlugs, components as componentRegistry } from '../src/shared/components';
import { addonsPublic, isHiddenComponent, stylesPublic } from '../src/shared/visibility';


const components = (query: string) => searchSite(query).filter(result => result.section === 'Components').map(result => result.url);

describe('site search', () => {
  test('hyphenated names are terms, and so are their parts', () => {
    expect(tokenize('<m-bottom-sheet peek-height>')).toEqual(['m-bottom-sheet', 'bottom', 'sheet', 'peek-height', 'peek', 'height']);
  });
  test('an attribute finds its component first', () => {
    const [first] = searchSite('peek-height');
    expect(first).toMatchObject({ section: 'Components', title: 'Bottom sheets', url: '/components/bottom-sheet/' });
    expect(first!.snippet).toContain('peek-height');
    expect(searchSite('peek')[0]!.url).toBe('/components/bottom-sheet/');
  });
  test('an attribute several elements share finds each of them', () => {
    expect(components('no-close-on-escape').slice(0, 4).sort())
      .toEqual(['/components/bottom-sheet/', '/components/dialog/', '/components/navigation-drawer/', '/components/side-sheet/']);
  });
  test('framework component names and child tags find their component', () => {
    expect(searchSite('MDialog')[0]!.url).toBe('/components/dialog/');
    expect(searchSite('Dialog')[0]!.url).toBe('/components/dialog/');
    expect(searchSite('m-menu-item')[0]!.url).toBe('/components/menu/');
    expect(searchSite('createDialog')[0]!.url).toBe('/components/dialog/');
  });
  test('a docs heading links to its section, and the anchor exists', () => {
    const result = searchSite('swatches only').find(hit => hit.section === 'Develop');
    if (!addonsPublic) { expect(result?.url.startsWith('/docs/addons/') ?? false).toBe(false); return; }
    expect(result).toMatchObject({ section: 'Develop', url: '/docs/addons/colorpicker/#swatches-only' });
    expect(renderDocument('colorpicker')!.html).toContain('id="swatches-only"');
  });
  test('component search labels name a family or Component', () => {
    expect(searchSite('peek-height').find(result => result.section === 'Components')?.group).toBe('Sheets');
    expect(searchSite('Dialog').find(result => result.url === '/components/dialog/')?.group).toBe('Component');
    if (addonsPublic) expect(searchSite('swatches only').find(result => result.section === 'Develop')?.group).toBe('Add-on');
    expect(searchSite('side sheet', 50).find(result => result.url.startsWith('/components/side-sheet/develop/'))?.group).toBe('Sheets');
  });
  test('an add-on uses its own path and result label', () => {
    if (!addonsPublic) { expect(searchSite('createAvatar').some(result => result.url.startsWith('/addons/'))).toBe(false); return; }
    expect(searchSite('createAvatar').find(result => result.url === '/addons/avatar/')).toMatchObject({
      section: 'Add-ons', group: 'Add-on', title: 'Avatar',
    });
  });
  test('results come one per page, grouped contiguously by section', () => {
    const results = searchSite('dialog', 50);
    expect(new Set(results.map(result => result.url.split('#')[0])).size).toBe(results.length);
    const seen = new Set<string>();
    let prev = '';
    for (const { section } of results) {
      if (section !== prev) {
        expect(seen.has(section)).toBe(false);
        seen.add(section);
        prev = section;
      }
    }
  });
  test('obvious guides and exact headings rank first without regressing component/API controls', () => {
    // "install": Installation or Get started in top two
    const installTop2 = searchSite('install').slice(0, 2).map(r => r.url.split('#')[0]);
    expect(installTop2.some(u => u === '/get-started/installation/' || u === '/get-started/')).toBe(true);
    expect(installTop2[0] === '/get-started/installation/' || installTop2[0] === '/get-started/').toBe(true);

    // "dark mode": Custom properties › Dark mode is first (beats component API substring match input-mode)
    expect(searchSite('dark mode')[0]).toMatchObject({ section: 'Styles', url: '/styles/custom-properties/#dark-mode' });

    // "theme": the Custom properties page itself comes before its sections (not #theme-origins)
    expect(searchSite('theme')[0]).toMatchObject({ section: 'Styles', url: '/styles/custom-properties/' });

    // Controls: component name and component-only API name stay first
    expect(searchSite('button')[0]?.url).toBe('/components/button/');
    expect(searchSite('peek-height')[0]?.url).toBe('/components/bottom-sheet/');
  });
  test('heading matching treats hyphens and spaces alike, and textSnippet tolerates missing body', () => {
    expect(searchSite('dark-mode')[0]).toMatchObject({ section: 'Styles', url: '/styles/custom-properties/#dark-mode' });
    // In Develop results for "peek-height", the exact "Peek height" heading ranks above unrelated Develop pages
    const peekDevelop = searchSite('peek-height', 20).filter(r => r.section === 'Develop');
    expect(peekDevelop[0]?.url).toBe('/components/bottom-sheet/develop/#peek-height');
    // Missing/empty body (e.g. /styles/workbench/ in dev mode) falls back to description without throwing
    expect(textSnippet(undefined, 'Theme workbench', ['workbench'])).toBe('Theme workbench');
    expect(textSnippet('', 'Theme workbench', ['workbench'])).toBe('Theme workbench');
  });
  test('the Styles pages are found by what they list', () => {
    // Stylesheets, Custom properties and Tailwind CSS are published Styles guides (2026-12-23); the other Styles pages show only under `bun run dev`.
    if (!stylesPublic) { expect(searchSite('typography', 50).some(result => result.url.startsWith('/styles/') && !isStylesGuide(result.url.split('#')[0]!))).toBe(false); return; }
    expect(searchSite('typography')[0]).toMatchObject({ section: 'Styles', url: '/styles/typography/' });
    expect(searchSite('primary container').find(result => result.section === 'Styles')?.url).toBe('/styles/color/');
  });
  test('a singular or plural name finds that component first', () => {
    expect(componentSlugs).toHaveLength(39);
    for (const slug of componentSlugs.filter(slug => !isHiddenComponent(slug))) {
      for (const query of nameForms(componentRegistry[slug].name)) {
        expect(searchSite(query)[0]?.url, query).toBe(`/components/${slug}/`);
      }
    }
  });
  test('these names open their own page, written out', () => {
    expect(searchSite('button')[0]?.url).toBe('/components/button/');
    expect(searchSite('fab')[0]?.url).toBe('/components/fab/');
    expect(searchSite('dialog')[0]?.url).toBe('/components/dialog/');
    expect(searchSite('text field')[0]?.url).toBe('/components/text-field/');
    expect(searchSite('date picker')[0]?.url).toBe('/components/datepicker/');
    expect(searchSite('progress indicator')[0]?.url).toBe('/components/progress/');
  });
  test('an empty or blank query has no results', () => {
    expect(searchSite('')).toEqual([]);
    expect(searchSite('   \n\t')).toEqual([]);
  });
  test('GET /api/search answers with JSON', async () => {
    const response = await handleRequest(new Request('http://localhost/api/search?q=peek-height&limit=3'));
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('application/json');
    const data = await response.json() as { results: { url: string }[] };
    expect(data.results.length).toBeLessThanOrEqual(3);
    expect(data.results[0]!.url).toBe('/components/bottom-sheet/');
  });
});
