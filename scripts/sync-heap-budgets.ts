// Copy the heap measurements from the tag for the installed material release.
// The Performance page will consume this copy when material ships the export.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dir, '..');
const { version } = JSON.parse(readFileSync(resolve(root, 'node_modules/material/package.json'), 'utf8')) as { version: string };
const url = `https://raw.githubusercontent.com/floor/material/v${version}/heap-budgets.json`;
const response = await fetch(url);
if (!response.ok) throw new Error(`${url} answered ${response.status}`);

const body = await response.text();
const report = JSON.parse(body) as { version?: unknown } | null;
if (report?.version !== version) {
  throw new Error(`${url}: expected material ${version}, got ${JSON.stringify(report?.version) ?? 'no version'}`);
}

const target = 'data/heap-budgets.json';
writeFileSync(resolve(root, target), body);
console.log(`${target}: material ${version}`);
