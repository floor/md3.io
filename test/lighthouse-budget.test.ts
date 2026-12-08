import { describe, expect, test } from 'bun:test';
import { budgetMisses, budgetPages, criticalPathLines } from '../scripts/check-lighthouse-budget';
import { sitemapPages } from '../src/server/seo';

const pass = { perf: 100, lcp: 1200, cls: 0 };

describe('Lighthouse budget', () => {
  test('the section pages and every component overview, and no other sitemap path', () => {
    const listed = sitemapPages().map(page => page.path);
    const pages = budgetPages(listed);
    const overviews = listed.filter(path => /^\/components\/[^/]+\/$/.test(path));
    expect(pages.slice(0, 5)).toEqual(['/', '/components/', '/get-started/', '/develop/', '/styles/']);
    expect(overviews.length).toBeGreaterThan(10);
    expect(pages.slice(5)).toEqual(overviews);
    expect(pages).not.toContain('/privacy/');
    expect(pages).not.toContain('/credits/');
    expect(pages.some(path => path.includes('/playground/'))).toBe(false);
  });

  test('a section missing from the sitemap is refused', () => {
    expect(() => budgetPages(['/'])).toThrow('/components/ is not in the sitemap');
  });

  test('the displayed score, LCP and CLS are what the budget compares', () => {
    expect(budgetMisses(pass)).toEqual([]);
    expect(budgetMisses({ ...pass, perf: 98 })).toEqual([]);
    expect(budgetMisses({ ...pass, perf: 97 })).toEqual(['perf']);
    expect(budgetMisses({ ...pass, lcp: 2499.4 })).toEqual([]);
    expect(budgetMisses({ ...pass, lcp: 2499.6 })).toEqual(['LCP']);
    expect(budgetMisses({ ...pass, lcp: 2500 })).toEqual(['LCP']);
    expect(budgetMisses({ ...pass, cls: 0.0494 })).toEqual([]);
    expect(budgetMisses({ ...pass, cls: 0.0496 })).toEqual(['CLS']);
    expect(budgetMisses({ ...pass, cls: 0.05 })).toEqual(['CLS']);
    expect(budgetMisses({ ...pass, perf: 92, lcp: 3300, cls: 0.057 })).toEqual(['perf', 'LCP', 'CLS']);
    expect(budgetMisses({ perf: null, lcp: null, cls: null, error: 'no result' })).toEqual(['error']);
  });

  test('the critical path names the blocking request, the longest chain and what LCP waits on', () => {
    const lines = criticalPathLines({
      'render-blocking-insight': { details: { type: 'list', items: [{ type: 'list-section', value: { type: 'table', items: [
        { url: 'https://127.0.0.1/dist/css/home.css', totalBytes: 81920, wastedMs: 420 },
      ] } }] } },
      'network-dependency-tree-insight': { details: { type: 'list', items: [{ type: 'list-section', value: { type: 'network-tree', chains: {
        a: { url: 'https://127.0.0.1/', navStartToEndTime: 600, transferSize: 30720, isLongest: false, children: {
          b: { url: 'https://127.0.0.1/dist/css/home.css', navStartToEndTime: 1800, transferSize: 81920, isLongest: true, children: {} },
        } },
      } } }] } },
      'lcp-breakdown-insight': { details: { type: 'list', items: [
        { type: 'list-section', value: { type: 'table', items: [
          { subpart: 'timeToFirstByte', duration: 100 },
          { subpart: 'elementRenderDelay', duration: 900 },
        ] } },
        { type: 'node', nodeLabel: 'p.hero__tagline' },
      ] } },
      'unused-css-rules': { numericValue: 28672 },
    });
    expect(lines).toContain('  /dist/css/home.css 80 KiB 420 ms');
    expect(lines).toContain('    */dist/css/home.css 1800 ms 80 KiB');
    expect(lines).toContain('  elementRenderDelay 900 ms');
    expect(lines).toContain('  element p.hero__tagline');
    expect(lines).toContain('unused-css: 28 KiB');
  });
});
