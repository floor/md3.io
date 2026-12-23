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
    const response = await handleRequest(new Request('http://localhost/core/design-tokens/'));
    const html = await response.text();
    expect(response.status).toBe(200);
    // The Overview's dates line (the owner, 2026-12-16): the export, the measurement, the commit and the M3 spec's update.
    expect(html).toContain('<p class="specs-overview__dates"><strong>material 3.21.0</strong>, exported 21 December 2026 · measured 20 December 2026 · <a class="text-link" href="https://github.com/floor/material/commit/b03d023a9aecbdc0d35040001c2ecac982e1bae6"');
    // Conformance leads: the status table's first group, then the Methodology.
    expect(html).toMatch(/<span class="token-group__name">Conform<\/span><span class="specs-status__num">[\d,]+<\/span><span class="specs-status__num">[\d.]+%<\/span>/);
    expect(html).toContain('id="specs-methodology"');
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
