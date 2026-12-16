// The settings-card recipe's copyable snippet runs: bundled like an app's entry, in Chromium,
// with no error — and its row reads the fields' value back, the days following the month.
import { test } from 'bun:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { scrollSettingsCardCode } from '../src/server/component-properties';

/** The snippet's imports, resolved to absolute modules so a temp entry can bundle them. */
const resolveImports = (code: string): string => code.replace(/(from\s*)'([^']+)'/g, (_, from: string, specifier: string) =>
  `${from}'${import.meta.resolve(specifier).replace(/^file:/, '')}'`).replace(/^import '([^']+)';/gm, (line, specifier: string) =>
    `import '${import.meta.resolve(specifier).replace(/^file:/, '')}';`);

test('the recipe snippet runs and reads back', async () => {
  const scratch = mkdtempSync(join(tmpdir(), 'settings-card-snippet-'));
  const entry = join(scratch, 'entry.ts');
  writeFileSync(entry, resolveImports(scrollSettingsCardCode()));
  const build = await Bun.build({ entrypoints: [entry], target: 'browser', minify: true });
  if (!build.success) throw new Error(build.logs.join('\n'));
  const script = build.outputs.find(output => output.path.endsWith('.js'))!;
  const html = '<!doctype html><meta charset="utf-8"><title>snippet</title>';
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch: request => new URL(request.url).pathname === '/snippet.js'
      ? new Response(script, { headers: { 'Content-Type': 'text/javascript' } })
      : new Response(html, { headers: { 'Content-Type': 'text/html' } }),
  });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(server.url.href);
  await page.addScriptTag({ url: `${server.url.href}snippet.js`, type: 'module' });
  await page.waitForSelector('m-card m-list-item');
  await page.waitForFunction(() => document.querySelectorAll('m-scroll-field').length >= 3);
  // The days follow the month: February, leap year or not, and the row reads it back.
  const readout = await page.evaluate(() => {
    const fields = [...document.querySelectorAll('m-scroll-field')] as (HTMLElement & { value?: string })[];
    const [, month] = fields;
    month.setAttribute('value', 'Feb');
    month.dispatchEvent(new CustomEvent('change', { bubbles: true }));
    return {
      readout: document.querySelector('m-list-item')!.getAttribute('trailing-text'),
      days: (fields[0] as unknown as { values?: string[] }).values?.length,
    };
  });
  if (errors.length) throw new Error(`the snippet errored: ${errors.join('; ')}`);
  if (readout.readout !== 'Feb 21, 2025') throw new Error(`the row read ${JSON.stringify(readout.readout)}`);
  if (readout.days !== 28) throw new Error(`February served ${readout.days} days`);
  await browser.close();
  server.stop(true);
}, 30000);
