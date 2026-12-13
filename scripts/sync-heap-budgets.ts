// Copy the heap measurements from the tag for the installed material release.
// The Performance page will consume this copy when material ships the export.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { heapBudgetFile, parseHeapBudgets } from '../src/server/material-heap-budgets';

const defaultRoot = resolve(import.meta.dir, '..');

function refFromArgs(argv: string[]): string | undefined {
  for (let i = 0; i < argv.length; i++) {
    if ((argv[i] === '--commit' || argv[i] === '--ref') && argv[i + 1]) return argv[i + 1];
  }
  return undefined;
}

export async function syncHeapBudgets(targetRoot = defaultRoot, ref?: string): Promise<string> {
  const { version } = JSON.parse(readFileSync(resolve(targetRoot, 'node_modules/material/package.json'), 'utf8')) as { version: string };
  const gitRef = ref ?? `v${version}`;
  const url = `https://raw.githubusercontent.com/floor/material/${gitRef}/heap-budgets.json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);

  const body = await response.text();
  parseHeapBudgets(body, version);

  writeFileSync(resolve(targetRoot, heapBudgetFile), body);
  console.log(`${heapBudgetFile}: material ${version}`);
  return version;
}

if (import.meta.main) {
  await syncHeapBudgets(defaultRoot, refFromArgs(process.argv.slice(2)));
}
