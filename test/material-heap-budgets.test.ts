import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { heapBudgetFile, heapBudgetMarkdown, loadHeapBudgets, parseHeapBudgets } from '../src/server/material-heap-budgets';

const report = {
  version: '3.17.4',
  measured: { commit: 'a'.repeat(40), date: '2026-12-07' },
  method: { browser: 'HeadlessChrome/test', trials: 3, calculation: 'Heap delta divided by instance count.', statistic: 'median', command: 'bun run heap-budgets:check --write' },
  components: [{
    component: 'textField',
    instances: 200,
    factory: { bytes: 42.125, ceilingBytes: 50, pass: true },
    element: { bytes: 80.0625, ceilingBytes: 80, pass: false },
  }],
};

describe('material heap budgets', () => {
  test('renders measurement provenance, method, and distinct factory and element results', () => {
    const markdown = heapBudgetMarkdown(parseHeapBudgets(JSON.stringify(report), '3.17.4'));
    expect(markdown).toContain(`/commit/${report.measured.commit}`);
    expect(markdown).toContain('2026-12-07 UTC');
    expect(markdown).toContain('v3.17.4/heap-budgets.json');
    expect(markdown).toContain('| Text field | 200 | 42.1 / 50 (pass) | 80.1 / 80 (fail) |');
    expect(markdown).toContain('HeadlessChrome/test');
    expect(markdown).toContain('median of 3 trials');
    expect(markdown).toContain(report.method.calculation);
  });

  test('the synced report matches the installed material or stays hidden for an unmatched preview', () => {
    const root = resolve(import.meta.dir, '..');
    const synced = JSON.parse(readFileSync(resolve(root, heapBudgetFile), 'utf8')) as { version: string };
    const installed = JSON.parse(readFileSync(resolve(root, 'node_modules/material/package.json'), 'utf8')) as { version: string; md3PreviewCommit?: string };
    if ((installed.md3PreviewCommit || /-next\.\d+$/.test(installed.version)) && synced.version !== installed.version) {
      expect(loadHeapBudgets(installed.version)).toBeNull();
    } else {
      expect(synced.version).toBe(installed.version);
      expect(loadHeapBudgets(installed.version)?.version).toBe(installed.version);
    }
  });

  test('loadHeapBudgets gives the budgets for a matching version', () => {
    const loaded = loadHeapBudgets(report.version, JSON.stringify(report));
    expect(loaded?.version).toBe(report.version);
    expect(loaded?.components).toHaveLength(1);
  });

  test('loadHeapBudgets hides the budgets, logging once, for a mismatched version', () => {
    // A fresh process isolates the once-only warning from page rendering and other tests.
    const modulePath = resolve(import.meta.dir, '../src/server/material-heap-budgets.ts');
    const result = Bun.spawnSync([process.execPath, '--eval', `
      import { loadHeapBudgets } from ${JSON.stringify(modulePath)};
      const body = process.argv[1];
      console.log(JSON.stringify([
        loadHeapBudgets('3.18.0-next.0', body),
        loadHeapBudgets('3.18.0-next.0', body),
      ]));
    `, JSON.stringify(report)], { stdout: 'pipe', stderr: 'pipe' });
    expect(result.exitCode).toBe(0);
    expect(JSON.parse(result.stdout.toString())).toEqual([null, null]);
    const lines = result.stderr.toString().trim().split(/\r?\n/);
    expect(lines).toEqual(['data/heap-budgets.json is for material 3.17.4; installed 3.18.0-next.0; heap budgets hidden. Run bun run heap-budgets:sync']);
  });

  test('loadHeapBudgets still throws for a malformed file', () => {
    expect(() => loadHeapBudgets(report.version, 'not json')).toThrow();
    expect(() => loadHeapBudgets(report.version, JSON.stringify({ ...report, components: [] }))).toThrow('components');
  });

  test('rejects a stale report or a report missing the measurement commit or result', () => {
    expect(() => parseHeapBudgets(JSON.stringify(report), '3.17.5')).toThrow('does not match material 3.17.5');
    expect(() => parseHeapBudgets(JSON.stringify({ ...report, measured: { date: report.measured.date } }), report.version)).toThrow('measured.commit');
    const row = report.components[0]!;
    const incomplete = { ...report, components: [{ ...row, factory: { ...row.factory, pass: undefined } }] };
    expect(() => parseHeapBudgets(JSON.stringify(incomplete), report.version)).toThrow('components[0].factory');
  });
});
