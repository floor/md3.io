// Copy the heap measurements from the tag for the installed material release.
// The Performance page will consume this copy when material ships the export.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { heapBudgetFile, parseHeapBudgets } from '../src/server/material-heap-budgets';

const root = resolve(import.meta.dir, '..');
const { version } = JSON.parse(readFileSync(resolve(root, 'node_modules/material/package.json'), 'utf8')) as { version: string };
const url = `https://raw.githubusercontent.com/floor/material/v${version}/heap-budgets.json`;
const response = await fetch(url);
if (!response.ok) throw new Error(`${url} answered ${response.status}`);

const body = await response.text();
parseHeapBudgets(body, version);

writeFileSync(resolve(root, heapBudgetFile), body);
console.log(`${heapBudgetFile}: material ${version}`);
