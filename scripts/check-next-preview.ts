// The production response remains byte-identical to the base; the only allowed
// addition is the home link when the registry's Preview is ahead.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { handleRequest, createRequestHandler } from '../server';
import { refreshReleases } from '../src/server/releases';

const originalFetch = globalThis.fetch;
const root = resolve(import.meta.dir, '..');
const baseFile = resolve(root, '.next-preview-baseline.ts');
const artifacts = resolve(root, 'analysis/next-preview/captures');
mkdirSync(artifacts, { recursive: true });
const baseline = process.env.MD3_PREVIEW_BASELINE;
let base: { handleRequest: typeof handleRequest } | undefined;
if (baseline) {
  assert.match(baseline, /^[a-f0-9]{7,40}$/, 'baseline must be a commit hash');
  writeFileSync(baseFile, execFileSync('git', ['show', `${baseline}:server.ts`], { cwd: root }));
  try {
    base = await import(baseFile);
    for (const path of ['/', '/get-started/', '/components/button/', '/components/button/develop/', '/develop/', '/robots.txt', '/sitemap.xml', '/not-found/']) {
      const a = await base!.handleRequest(new Request(`http://localhost${path}`)), b = await handleRequest(new Request(`http://localhost${path}`));
      assert.equal(a.status, b.status, path);
      assert.deepEqual([...a.headers], [...b.headers], path);
      assert.equal(await a.text(), await b.text(), `${path}: production bytes before/after`);
    }
  } finally { unlinkSync(baseFile); }
  console.log('Preview production baseline: 8 routes byte-identical with MD3_PREVIEW unset.');
}

// A registry fixture is necessary: today's latest and next can be the same.
globalThis.fetch = (async (input, init) => {
  if (String(input) === 'https://registry.npmjs.org/-/package/material/dist-tags') return Response.json({ latest: '3.17.2', next: '3.18.0-next.10' });
  return originalFetch(input, init);
}) as typeof fetch;
await refreshReleases();
globalThis.fetch = originalFetch;
const preview = createRequestHandler({ version: '3.18.0-next.10', published: '2026-12-06T09:00:00Z', gitHead: 'a'.repeat(40), sha: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim() });
const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: async request => {
  const url = new URL(request.url);
  if (url.pathname === '/_preview-mode/') return preview(new Request(new URL('/', url), request));
  const response = await handleRequest(request);
  if (url.pathname !== '/_before/') return response;
  // The exact base HTML for the before capture, with the same build and fonts.
  return base!.handleRequest(new Request(new URL('/', url), request));
} });
const browser = await chromium.launch();
try {
  for (const width of [1024, 390]) for (const mode of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    await context.addInitScript(({ mode }) => { localStorage.setItem('md3-theme-mode', mode); localStorage.setItem('md3-release', 'next'); }, { mode });
    const page = await context.newPage();
    for (const [name, path] of [...(base ? [['before', '/_before/']] : []), ['after', '/']]) {
      await page.goto(`${server.url.origin}${path}`);
      await page.waitForLoadState('networkidle');
      await page.evaluate(async () => { await document.fonts.ready; });
      // Explicitly set the mode as well: capture settings use the site's current storage format.
      await page.evaluate(mode => document.documentElement.dataset.themeMode = mode, mode);
      await page.waitForTimeout(1000);
      const link = page.getByRole('link', { name: 'See the site on this version' });
      assert.equal(await link.count(), name === 'after' ? 1 : 0);
      if (name === 'after') {
        await link.waitFor({ state: 'visible' });
        assert.equal(await link.getAttribute('href'), 'https://next.md3.io/');
        await page.locator('m-chips.hero__release').evaluate((host: Element & { value?: string }) => {
          host.value = 'latest'; document.documentElement.dataset.release = 'latest';
        });
        assert.equal(await link.isVisible(), false, 'Latest hides the preview-only link');
        await page.evaluate(() => document.documentElement.dataset.release = 'next');
        await link.waitFor({ state: 'visible' });
        await link.focus();
        assert.equal(await link.evaluate(el => el === document.activeElement), true, 'the link is keyboard reachable');
      }
      await page.locator('.home-hero__install').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${artifacts}/${width}-${mode}-${name}.png` });
    }
    await page.goto(`${server.url.origin}/_preview-mode/`);
    await page.waitForLoadState('networkidle');
    await page.evaluate(mode => document.documentElement.dataset.themeMode = mode, mode);
    await page.waitForTimeout(1000);
    const banner = page.getByRole('complementary', { name: 'Material next preview' });
    await banner.waitFor({ state: 'visible' });
    const box = await banner.boundingBox(); assert(box && box.width > 0);
    assert(box.x >= 0 && box.x + box.width <= width + 1, 'banner fits narrow screens');
    await page.screenshot({ path: `${artifacts}/${width}-${mode}-preview-mode.png` });
    await context.close();
  }
  console.log('Next preview: production baseline unchanged; home link toggles with release; captures at 1024/390, light/dark.');
} finally { await browser.close(); server.stop(true); globalThis.fetch = originalFetch; }
