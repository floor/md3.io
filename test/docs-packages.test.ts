import { expect, test } from 'bun:test';
import { dirname, resolve } from 'node:path';
import { docsPackageModules } from '../scripts/check-docs/packages';

test('docs modules serve the vlist dependency resolved from add-ons', async () => {
  const root = resolve(import.meta.dir, '..');
  const addons = resolve(root, 'node_modules/material-addons');
  const { served, moduleURL } = docsPackageModules(root);
  const entry = Bun.resolveSync('vlist', addons);
  const directory = served.find(pkg => pkg.url === '/vlist/')!.dirs[0]!;
  expect(directory).toBe(dirname(entry));
  const url = moduleURL('vlist', addons);
  expect(url.startsWith('/vlist/')).toBe(true);
  expect(resolve(directory, url.slice('/vlist/'.length))).toBe(entry);
  expect(await Bun.file(entry).exists()).toBe(true);
  expect(moduleURL('material/core/compose', addons)).toStartWith('/material/');
  expect(moduleURL('material-addons', root)).toStartWith('/addons/');
  expect(moduleURL('material-addons/styles', root)).toBe('data:text/javascript,');
});
