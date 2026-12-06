import type { MatrixFile } from '../src/server/specs-db';

interface CoverageCount { tokens: number; measured: number; unmeasured: number; notApplicable: number; coveragePercent: number | null }
interface Coverage {
  schema: 1; compose: { version: string; commit: string };
  totals: CoverageCount; components: ({ component: string } & CoverageCount)[];
  entries: { component: string; file: string; token: string; status: string; rowId?: string; reason?: string }[];
}
/** Fail before writing either vendored file if a release cannot support the page's numbers. */
export function validateSpecsBundle(rawMatrix: unknown, rawCoverage: unknown, version: string) {
  const matrix = rawMatrix as MatrixFile, coverage = rawCoverage as Coverage;
  if (matrix?.schema !== 1 || matrix.material !== version || !/^\d{4}-\d{2}-\d{2}$/.test(matrix.measured) || !matrix.components?.length) throw new Error(`Invalid matrix publication for ${version}`);
  if (coverage?.schema !== 1 || !coverage.entries?.length || coverage.compose?.version !== matrix.references.compose.version || coverage.compose?.commit !== matrix.references.compose.commit) throw new Error('Matrix and coverage must use the same pinned Compose reference');
  const componentIds = new Set(matrix.components.map(component => component.id));
  if (componentIds.size !== matrix.components.length || coverage.components.length !== componentIds.size || new Set(coverage.components.map(component => component.component)).size !== componentIds.size || coverage.components.some(component => !componentIds.has(component.component))) throw new Error('Matrix and coverage component rosters differ');
  const ids = new Set<string>();
  for (const component of matrix.components) for (const row of component.properties) {
    if (ids.has(row.id)) throw new Error(`Duplicate matrix row ${row.id}`);
    if (typeof row.material?.value !== 'string' || !['match', 'drift', 'no-value'].includes(row.status?.spec) || !['match', 'drift', 'no-value'].includes(row.status?.compose)) throw new Error(`Invalid matrix row ${row.id}`);
    ids.add(row.id);
  }
  for (const count of [coverage.totals, ...coverage.components]) {
    const numbers = [count.tokens, count.measured, count.unmeasured, count.notApplicable];
    if (numbers.some(value => !Number.isInteger(value) || value < 0) || count.tokens !== count.measured + count.unmeasured + count.notApplicable) throw new Error('Invalid coverage counts');
    const applicable = count.measured + count.unmeasured;
    const percent = applicable ? Math.round(10000 * count.measured / applicable) / 100 : null;
    if (count.coveragePercent !== percent) throw new Error('Coverage percentage does not match the applicable token counts');
  }
  for (const entry of coverage.entries) {
    if (!componentIds.has(entry.component) || !['measured', 'unmeasured', 'not-applicable'].includes(entry.status)) throw new Error('Invalid coverage entry');
    if (entry.status === 'measured' && (!entry.rowId || !ids.has(entry.rowId))) throw new Error(`Coverage names an unknown matrix row ${entry.rowId}`);
  }
  return { matrix, coverage, rows: ids.size };
}
