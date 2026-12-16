import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { exportSummary } from '../src/server/specs-export';
import { DEFAULT_LIMIT, MAX_LIMIT, SPECS_REFERENCES } from '../src/server/specs-api';

const fetchApi = (path: string) => handleRequest(new Request(`http://md3.test${path}`));

describe('Specs JSON API (/api/specs/<reference>/...)', () => {
  test('GET /api/specs/m3/stats/ agrees with totals.json and carries cache/robots headers', async () => {
    const res = await fetchApi('/api/specs/m3/stats/');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');

    const body = await res.json() as {
      reference: string;
      references: string[];
      components: number;
      material: { total: number; match: number; differs: number; candidate: number; notImplemented: number; acceptedDeviation: number; percent: number | null };
      kinds: Record<string, number>;
    };
    const summary = exportSummary()!;
    expect(body.reference).toBe('m3');
    expect(body.references).toEqual([...SPECS_REFERENCES]);
    expect(body.components).toBeGreaterThan(20);
    expect(body.material.total).toBe(summary.material.denominator);
    expect(body.material.match).toBe(summary.material.match);
    expect(body.material.differs).toBe(summary.material.differs);
    expect(body.material.candidate).toBe(summary.material.candidate);
    expect(body.material.notImplemented).toBe(summary.material.notImplemented);
    expect(body.material.acceptedDeviation).toBe(summary.material.acceptedDeviation);
    const expectedConform = Math.round(100 * (summary.material.match + summary.material.acceptedDeviation) / summary.material.denominator);
    expect(body.material.percent).toBe(expectedConform);
    // Stats percent matches the Overview page's conform figure (match + accepted deviation).
    const overviewHtml = await (await fetchApi('/specs/')).text();
    const overviewMatch = overviewHtml.match(/material against Material Design 3:\s*(\d+)% conform/);
    expect(overviewMatch).not.toBeNull();
    expect(body.material.percent).toBe(Number(overviewMatch![1]));
    expect(Object.values(body.kinds).reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  });

  test('GET /api/specs/m3/tokens/ supports paging, sorting, filtering, search and group counts', async () => {
    const res = await fetchApi('/api/specs/m3/tokens/?limit=25&offset=0&sort=name&order=asc');
    expect(res.status).toBe(200);
    const body = await res.json() as {
      items: { id: string; name: string; component: string; kind: string; material: { status: string } }[];
      total: number;
      limit: number;
      offset: number;
      hasMore: boolean;
      groups: Record<string, number>;
    };
    expect(body.items.length).toBe(25);
    expect(body.limit).toBe(25);
    expect(body.offset).toBe(0);
    expect(body.hasMore).toBe(true);
    expect(Object.values(body.groups).reduce((a, b) => a + b, 0)).toBe(body.total);
    for (let i = 1; i < body.items.length; i++) {
      expect(body.items[i - 1]!.name.toLowerCase() <= body.items[i]!.name.toLowerCase()).toBe(true);
    }

    // Desc sort reverses order
    const descRes = await fetchApi('/api/specs/m3/tokens/?limit=10&sort=name&order=desc');
    expect(descRes.status).toBe(200);
    const descBody = await descRes.json() as { items: { name: string }[] };
    for (let i = 1; i < descBody.items.length; i++) {
      expect(descBody.items[i - 1]!.name.toLowerCase() >= descBody.items[i]!.name.toLowerCase()).toBe(true);
    }

    // Filter by component, material status, and literal search q
    const filtered = await (await fetchApi('/api/specs/m3/tokens/?component=button&material=match&q=container&limit=50')).json() as {
      items: { component: string; material: { status: string }; name: string; key: string }[];
      total: number;
    };
    expect(filtered.total).toBeGreaterThan(0);
    for (const item of filtered.items) {
      expect(item.component).toBe('button');
      expect(item.material.status).toBe('match');
      expect(`${item.name} ${item.key}`.toLowerCase()).toContain('container');
    }
  });

  test('GET /api/specs/m3/components/ returns per-component counts, family groups, and supports sort/filter', async () => {
    const res = await fetchApi('/api/specs/m3/components/?sort=total&order=desc');
    expect(res.status).toBe(200);
    const body = await res.json() as {
      items: { id: string; name: string; family: string; material: { total: number; match: number; percent: number | null } }[];
      total: number;
      families: Record<string, number>;
    };
    expect(body.total).toBeGreaterThan(20);
    expect(body.items.length).toBe(body.total);
    expect(Object.values(body.families).reduce((a, b) => a + b, 0)).toBe(body.total);
    for (let i = 1; i < body.items.length; i++) {
      expect(body.items[i - 1]!.material.total >= body.items[i]!.material.total).toBe(true);
    }

    const buttons = await (await fetchApi('/api/specs/m3/components/?family=Buttons')).json() as {
      items: { family: string }[];
      total: number;
    };
    expect(buttons.total).toBeGreaterThan(0);
    for (const item of buttons.items) expect(item.family).toBe('Buttons');
  });

  test('validates reference, sort, order, status, and clamps limits', async () => {
    const unknownRef = await fetchApi('/api/specs/m2/tokens/');
    expect(unknownRef.status).toBe(404);
    expect((await unknownRef.json() as { references: string[] }).references).toEqual([...SPECS_REFERENCES]);

    expect((await fetchApi('/api/specs/m3/tokens/?sort=bogus')).status).toBe(400);
    expect((await fetchApi('/api/specs/m3/tokens/?order=sideways')).status).toBe(400);
    expect((await fetchApi('/api/specs/m3/tokens/?material=not-a-status')).status).toBe(400);
    expect((await fetchApi('/api/specs/m3/components/?sort=bogus')).status).toBe(400);

    const clampedHigh = await (await fetchApi('/api/specs/m3/tokens/?limit=99999&offset=-50')).json() as { limit: number; offset: number };
    expect(clampedHigh.limit).toBe(MAX_LIMIT);
    expect(clampedHigh.offset).toBe(0);

    const defaulted = await (await fetchApi('/api/specs/m3/tokens/')).json() as { limit: number };
    expect(defaulted.limit).toBe(DEFAULT_LIMIT);
  });

  test('/api/ routes stay excluded from sitemap.xml and carry X-Robots-Tag: noindex', async () => {
    const sitemap = await (await fetchApi('/sitemap.xml')).text();
    expect(sitemap).not.toContain('/api/');
    const robots = await (await fetchApi('/robots.txt')).text();
    expect(robots).not.toContain('/api/');
    expect((await fetchApi('/api/specs/m3/tokens/')).headers.get('X-Robots-Tag')).toBe('noindex');
  });

  test('/specs/matrix/ renders a compact first-screen shell wired to /api/specs/m3/tokens/', async () => {
    const res = await fetchApi('/specs/matrix/');
    expect(res.status).toBe(200);
    const html = await res.text();
    // Drops from ~8 MB (all 4,500+ rows) to a small first-screen shell well under 250 KB.
    expect(Buffer.byteLength(html, 'utf8')).toBeLessThan(250_000);
    expect(html).toContain('data-endpoint="/api/specs/m3/tokens/"');
    expect(html).toContain('data-matrix-count');
    expect(html).toContain('data-matrix-sort-status');
    const fallbackRows = html.match(/<li class="token-row">/g) ?? [];
    expect(fallbackRows.length).toBeGreaterThan(0);
    expect(fallbackRows.length).toBeLessThanOrEqual(20);

    // Token items carry per-column cell HTML for the vlist table.
    const page = await (await fetchApi('/api/specs/m3/tokens/?limit=1')).json() as {
      items: { cells: { token: string; kind: string; spec: string; material: string } }[];
    };
    expect(page.items[0]!.cells.token).toContain('token-row__name');
    expect(page.items[0]!.cells.kind).toContain('token-kind-icon');
    expect(page.items[0]!.cells.spec).toContain('token-value');
    expect(page.items[0]!.cells.material).toContain('token-impl');
  });
});
