import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { loadCoverage, loadMatrix, specsSummary, specsVersions } from '../src/server/specs';
import { buildIndex, queryRows, type MatrixFile } from '../src/server/specs-db';
import currentJson from '../data/specs/3.17.2.json';
import previousJson from '../data/specs/3.16.10.json';

const current = currentJson as MatrixFile;
const previous = previousJson as MatrixFile;

describe('Specs on material 3.17.2', () => {
  test('the page names the latest vendored release and the data measurement date', async () => {
    const response = await handleRequest(new Request('http://localhost/specs/'));
    const html = await response.text();
    expect(response.status).toBe(200);
    // The overview counts against M3's tokens, as a component's page (the owner, 2026-12-07).
    expect(html).toMatch(/<h3>material (?:3\.17\.2|<a class="text-link" href="https:\/\/github\.com\/floor\/material\/commit\/[0-9a-f]{40}"[^>]*>[0-9a-f]{7}(?:<span class="sr-only">[^<]*<\/span>)?<\/a>)<\/h3><p>(?:Exported|Measured) \d+ \w+ 2026(?: · measured \d+ \w+ 2026)?<\/p>/);
    // Conformance leads; measured coverage sits below it, before the two count columns.
    expect(html).toMatch(/[\d,]+ <span>of [\d,]+<\/span><\/div><div class="matrix-card__caption">[\d,]+ measured<\/div><ul class="matrix-card__meta"><li class="matrix-card__col">/);
    expect(html).toContain('one mark per M3 token');
  });
  test('the default API reports the current data and previous versions remain available', () => {
    expect(specsVersions()[0]).toBe('3.17.2');
    expect(loadMatrix()?.material).toBe('3.17.2');
    expect(specsSummary(null)).toMatchObject({ material: '3.17.2', measured: '2026-12-03', total: { rows: 886 } });
    expect(specsSummary('3.16.10')?.total.rows).toBe(previous.components.reduce((n, c) => n + c.properties.length, 0));
    expect(loadMatrix('3.16.10')).toEqual(previous);
    expect(loadCoverage('3.16.10')?.totals.coveragePercent).toBe(25.51);
    expect(loadCoverage('3.17.2')?.totals.coveragePercent).toBe(28.44);
  });
  test('the row index loads both releases without mixing versions', () => {
    const db = buildIndex([{ version: '3.16.10', matrix: previous }, { version: '3.17.2', matrix: current }]);
    try {
      for (const matrix of [previous, current]) {
        const rows = matrix.components.flatMap(component => component.properties);
        const page = queryRows(db, { version: matrix.material, limit: 3 });
        expect(page.total).toBe(rows.length);
        expect(page.rows.map(row => row.id)).toEqual(rows.slice(0, 3).map(row => row.id));
      }
    } finally { db.close(); }
  });
});
