import { describe, expect, test } from 'bun:test';
import { heapBudgetMarkdown, parseHeapBudgets } from '../src/server/material-heap-budgets';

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
    expect(markdown).toContain('| Text field | 200 | 42.125 / 50 (pass) | 80.0625 / 80 (fail) |');
    expect(markdown).toContain('HeadlessChrome/test');
    expect(markdown).toContain('median of 3 trials');
    expect(markdown).toContain(report.method.calculation);
  });

  test('rejects a stale report or a report missing the measurement commit or result', () => {
    expect(() => parseHeapBudgets(JSON.stringify(report), '3.17.5')).toThrow('does not match material 3.17.5');
    expect(() => parseHeapBudgets(JSON.stringify({ ...report, measured: { date: report.measured.date } }), report.version)).toThrow('measured.commit');
    const row = report.components[0]!;
    const incomplete = { ...report, components: [{ ...row, factory: { ...row.factory, pass: undefined } }] };
    expect(() => parseHeapBudgets(JSON.stringify(incomplete), report.version)).toThrow('components[0].factory');
  });
});
