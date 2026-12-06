import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';

const get = (path: string) => handleRequest(new Request(`http://localhost${path}`));

describe('specs coverage', () => {
  test('the API pages every Compose token, filtered by status, kind and search', async () => {
    const all = await (await get('/api/specs/coverage/?limit=5')).json() as { total: number; items: { group: string; csv: string[] }[] };
    expect(all.total).toBeGreaterThan(2000);
    expect(all.items).toHaveLength(5);
    const measured = await (await get('/api/specs/coverage/?status=measured&limit=2500')).json() as typeof all;
    expect(measured.items.every(item => item.csv[5] === 'measured' && item.csv[6]!.includes('/'))).toBe(true);
    const search = await (await get('/api/specs/coverage/?q=containerheight&kind=dp&limit=2500')).json() as typeof all;
    expect(search.total).toBeGreaterThan(0);
    expect(search.items.every(item => item.csv[2]!.toLowerCase().includes('containerheight') && item.csv[3] === 'dp')).toBe(true);
  });
  test('the Coverage tab has its header tab, the totals and the list', async () => {
    const html = await (await get('/specs/coverage/')).text();
    expect(html).toContain('href="/specs/coverage/" aria-current="page"');
    expect(html).toContain('data-endpoint="/api/specs/coverage/"');
    expect(html).toMatch(/Measures <strong>[\d,]+ of [\d,]+<\/strong> Compose Material 3/);
  });
});
