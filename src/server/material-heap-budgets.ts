import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const heapBudgetFile = 'data/heap-budgets.json';
const reportPath = resolve(import.meta.dir, '../..', heapBudgetFile);
const materialRepo = 'https://github.com/floor/material';

const object = (value: unknown, field: string): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`Invalid heap report field: ${field}`);
  return value as Record<string, unknown>;
};
const text = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Invalid heap report field: ${field}`);
  return value;
};
const count = (value: unknown, field: string): number => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) throw new Error(`Invalid heap report field: ${field}`);
  return value;
};

function measurement(value: unknown, field: string) {
  const { bytes, ceilingBytes, pass } = object(value, field);
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) ||
      typeof ceilingBytes !== 'number' || !Number.isFinite(ceilingBytes) || ceilingBytes < 0 ||
      typeof pass !== 'boolean') throw new Error(`Invalid heap report measurement: ${field}`);
  return { bytes, ceilingBytes, pass };
}

/** The report is for another material version: hidden, not fatal (unlike a malformed file). */
export class HeapBudgetVersionMismatchError extends Error {
  constructor(readonly reportVersion: string, readonly materialVersion: string) {
    super(`Heap report version ${JSON.stringify(reportVersion)} does not match material ${materialVersion}`);
    this.name = 'HeapBudgetVersionMismatchError';
  }
}

export function parseHeapBudgets(body: string, version: string) {
  const report = object(JSON.parse(body), 'report');
  if (report.version !== version) {
    if (typeof report.version === 'string') throw new HeapBudgetVersionMismatchError(report.version, version);
    throw new Error(`Heap report version ${JSON.stringify(report.version) ?? '(missing)'} does not match material ${version}`);
  }
  const measured = object(report.measured, 'measured');
  const commit = text(measured.commit, 'measured.commit');
  const date = text(measured.date, 'measured.date');
  if (!/^[0-9a-f]{40}$/i.test(commit)) throw new Error('Invalid heap report field: measured.commit');
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)?$/.test(date) || !Number.isFinite(Date.parse(date))) {
    throw new Error('Invalid heap report field: measured.date');
  }
  const method = object(report.method, 'method');
  if (!Array.isArray(report.components) || !report.components.length) throw new Error('Invalid heap report field: components');
  return {
    version,
    measured: { commit, date },
    method: {
      browser: text(method.browser, 'method.browser'),
      trials: count(method.trials, 'method.trials'),
      calculation: text(method.calculation, 'method.calculation'),
      statistic: text(method.statistic, 'method.statistic'),
      command: text(method.command, 'method.command'),
    },
    components: report.components.map((value: unknown, index) => {
      const field = `components[${index}]`;
      const row = object(value, field);
      return {
        component: text(row.component, `${field}.component`),
        instances: count(row.instances, `${field}.instances`),
        factory: measurement(row.factory, `${field}.factory`),
        element: measurement(row.element, `${field}.element`),
      };
    }),
  };
}

let mismatchLogged = false;

export function loadHeapBudgets(version: string, body?: string) {
  try {
    return parseHeapBudgets(body ?? readFileSync(reportPath, 'utf8'), version);
  } catch (error) {
    // A newer material than the report (the next preview installs material@next): keep serving
    // without the budgets, as when the file is missing, and say so once.
    if (error instanceof HeapBudgetVersionMismatchError) {
      if (!mismatchLogged) {
        mismatchLogged = true;
        console.warn(`${heapBudgetFile} is for material ${error.reportVersion}; installed ${error.materialVersion}; heap budgets hidden. Run bun run heap-budgets:sync`);
      }
      return null;
    }
    // The pinned release may predate the export.
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new Error(`${heapBudgetFile}: ${(error as Error).message}. Run bun run heap-budgets:sync`, { cause: error });
  }
}

const markdownText = (value: string) =>
  value.trim().replace(/\s+/g, ' ').replace(/[&<>\x60*_{}\[\]\\|#!]/g, char => `&#${char.charCodeAt(0)};`);
const componentLabel = (name: string) =>
  markdownText(name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, char => char.toUpperCase()));
const number = new Intl.NumberFormat('en', { maximumSignificantDigits: 17 });
const idleBytes = new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const cell = ({ bytes, ceilingBytes, pass }: ReturnType<typeof measurement>) =>
  `${idleBytes.format(bytes)} / ${number.format(ceilingBytes)} (${pass ? 'pass' : 'fail'})`;

export function heapBudgetMarkdown(report: ReturnType<typeof parseHeapBudgets>): string {
  const { version, measured, method, components } = report;
  return [
    `Measured for **material ${version}** at [\`${measured.commit.slice(0, 12)}\`](${materialRepo}/commit/${measured.commit}) on ${measured.date.slice(0, 10)} UTC. [Release export](${materialRepo}/blob/v${version}/heap-budgets.json)`,
    '',
    'Each cell gives the measured bytes per idle instance, the ceiling in bytes, and the result.',
    'Measured bytes are rounded to one decimal place. The result uses the full measurement.',
    '',
    '| Component | Instances per trial | Factory | Custom element |',
    '| --- | ---: | ---: | ---: |',
    ...components.map(({ component, instances, factory, element }) =>
      `| ${componentLabel(component)} | ${number.format(instances)} | ${cell(factory)} | ${cell(element)} |`),
    '',
    '### Measurement method',
    '',
    `Browser: ${markdownText(method.browser)}. The table reports the ${markdownText(method.statistic)} of ${number.format(method.trials)} trials per component and API.`,
    '',
    markdownText(method.calculation),
  ].join('\n');
}

export function withHeapBudgets(source: string, version: string): string {
  const report = loadHeapBudgets(version);
  const measurements = report ? heapBudgetMarkdown(report)
    : 'The per-component results will appear here with the release’s measurement file.';
  const command = report?.method.command ?? 'bun run build\nbun run heap-budgets:check';
  return source.replace('<!-- heap-report -->', () => measurements)
    .replace('<!-- heap-command -->', () => command.split(/\r?\n/).map(line => `    ${line}`).join('\n'));
}
