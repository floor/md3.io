import { describe, expect, test } from 'bun:test';
import { budgetMisses, budgetPages } from '../scripts/check-lighthouse-budget';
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
    expect(budgetMisses({ ...pass, lcp: 1499.4 })).toEqual([]);
    expect(budgetMisses({ ...pass, lcp: 1499.6 })).toEqual(['LCP']);
    expect(budgetMisses({ ...pass, lcp: 1500 })).toEqual(['LCP']);
    expect(budgetMisses({ ...pass, cls: 0.0494 })).toEqual([]);
    expect(budgetMisses({ ...pass, cls: 0.0496 })).toEqual(['CLS']);
    expect(budgetMisses({ ...pass, cls: 0.05 })).toEqual(['CLS']);
    expect(budgetMisses({ ...pass, perf: 92, lcp: 3300, cls: 0.057 })).toEqual(['perf', 'LCP', 'CLS']);
    expect(budgetMisses({ perf: null, lcp: null, cls: null, error: 'no result' })).toEqual(['error']);
  });
});
