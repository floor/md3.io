// Preview identity stays in the existing UI. Exercise both real server modes and
// intercept only cross-site navigation so this check never visits the live sites.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, mkdtempSync, symlinkSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, type Browser } from 'playwright';
import { handleRequest } from '../server';
import { installedPreviewAddons } from '../src/server/next-preview';
import { previewNumber, releaseVersion, switchVersion } from '../src/server/releases';

const root = resolve(import.meta.dir, '..');
const artifacts = resolve(root, 'analysis/preview-site-switch/captures');
mkdirSync(artifacts, { recursive: true });
const baseline = process.env.MD3_PREVIEW_BASELINE;
if (baseline) {
  assert.match(baseline, /^[a-f0-9]{7,40}$/);
  const baselineRoot = mkdtempSync(join(tmpdir(), 'md3-preview-baseline-'));
  // Compare the complete committed source, including templates and shared modules.
  execFileSync('git', ['worktree', 'add', '--detach', baselineRoot, baseline], { cwd: root, stdio: 'pipe' });
  symlinkSync(resolve(root, 'node_modules'), resolve(baselineRoot, 'node_modules'), 'dir');
  symlinkSync(resolve(root, 'dist'), resolve(baselineRoot, 'dist'), 'dir');
  try {
    const snapshot = async (entry: string) => {
      const env = { ...process.env }; delete env.MD3_PREVIEW;
      const child = Bun.spawn([process.execPath, resolve(root, 'scripts/preview-production-snapshot.ts'), entry], { env, stdout: 'pipe', stderr: 'pipe' });
      const [code, output, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
      assert.equal(code, 0, `production snapshot: ${error}`);
      return JSON.parse(output) as { path: string; status: number; headers: string[][]; body: string }[];
    };
    const [before, after] = await Promise.all([snapshot(resolve(baselineRoot, 'server.ts')), snapshot(resolve(root, 'server.ts'))]);
    const outsideReleaseChoice = (body: string, path: string) => {
      const start = body.indexOf(path === '/' ? '<div class="hero__install">' : '<div class="start-install">');
      const end = body.indexOf(path === '/' ? '<div class="hero__notes">' : '<div class="start-cards">', start);
      assert(start > 0 && end > start, `${path}: shared release-choice boundaries exist`);
      return body.slice(0, start) + '<!-- release site choice -->' + body.slice(end);
    };
    const previousReleaseBoot = `    (() => { let release; try { release = localStorage.getItem('md3-release'); } catch {} if (["latest","next"].includes(release)) document.documentElement.dataset.release = release; })();\n`;
    const withSiteRelease = (body: string) => {
      if (!body.startsWith('<!doctype html>')) return body;
      assert(body.includes(previousReleaseBoot), 'baseline has exactly the retired saved-release bootstrap');
      assert.equal(body.split(previousReleaseBoot).length, 2);
      assert(body.includes('<html lang="en" data-navigation-shell="site-v1">'));
      return body.replace(previousReleaseBoot, '').replace('<html lang="en" data-navigation-shell="site-v1">', '<html lang="en" data-navigation-shell="site-v1" data-release="latest">');
    };
    assert.equal(before.length, 8); assert.equal(after.length, before.length);
    const homeModified = execFileSync('git', ['log', '-1', '--format=%cd', '--date=short', 'HEAD', '--', 'src/server/shells/homepage.eta'], { cwd: root, encoding: 'utf8' }).trim();
    assert.match(homeModified, /^\d{4}-\d{2}-\d{2}$/);
    for (let i = 0; i < before.length; i++) {
      const a = before[i]!, b = after[i]!;
      assert.equal(a.path, b.path); assert.equal(a.status, b.status, a.path); assert.deepEqual(a.headers, b.headers, a.path);
      let expected = withSiteRelease(a.body);
      if (a.path === '/sitemap.xml') {
        // The home source changed: only that URL's commit-derived date follows it.
        const homeEntry = /(<url><loc>https:\/\/md3\.io\/<\/loc><lastmod>)\d{4}-\d{2}-\d{2}(<\/lastmod>)/g;
        assert.equal([...expected.matchAll(homeEntry)].length, 1);
        assert.equal([...b.body.matchAll(homeEntry)].length, 1);
        assert(b.body.includes(`<url><loc>https://md3.io/</loc><lastmod>${homeModified}</lastmod>`));
        expected = expected.replace(homeEntry, `$1${homeModified}$2`);
      }
      assert.ok(a.path === '/' || a.path === '/get-started/' ? outsideReleaseChoice(expected, a.path) === outsideReleaseChoice(b.body, a.path) : expected === b.body, `${a.path}: production bytes unchanged outside the explicit site release, shared release choice and home modification date`);
    }
    console.log('Production baseline: eight routes byte-identical outside the site-release bootstrap, shared release choice and home modification date.');
  } finally { execFileSync('git', ['worktree', 'remove', '--force', baselineRoot], { cwd: root, stdio: 'pipe' }); }
}

// Nothing live decides this check: npm does not answer the sites (without-registry.ts; the stable one, in this process,
// asks nothing), and production is the stable site below.
const stable = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
// The preview site reads Stable from production's pages (releases.ts, refreshProductionBuild): here, from this check's
// own stable site. Read from the live md3.io, the label followed what production ran that day, and a material bump
// failed until production had deployed it.
const env = { ...process.env, HOST: '127.0.0.1', PORT: '0', MD3_PREVIEW: 'next', MD3_PRODUCTION_ORIGIN: stable.url.origin };
const preview = [process.execPath, '--preload', './scripts/without-registry.ts', 'server.ts'];
const child = Bun.spawn(preview, { cwd: root, env, stdout: 'pipe', stderr: 'pipe' });
let startup = '';
let readyResolve!: (origin: string) => void, readyReject!: (error: Error) => void;
const ready = new Promise<string>((resolve, reject) => { readyResolve = resolve; readyReject = reject; });
const drain = (async () => {
  const reader = child.stdout.getReader();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      startup += new TextDecoder().decode(value);
      const match = /md3\.io ready at (http:\/\/[^\s]+)/.exec(startup);
      if (match) readyResolve(new URL(match[1]!).origin);
    }
  } finally { reader.releaseLock(); }
})();
const stderr = new Response(child.stderr).text();
void child.exited.then(code => readyReject(new Error(`preview stopped (${code}): ${startup}`)));
const timeout = setTimeout(() => readyReject(new Error(`preview startup timed out: ${startup}`)), 30000);
let browser: Browser | undefined;
try {
  const previewOrigin = await ready; clearTimeout(timeout);
  browser = await chromium.launch();
  const installed = JSON.parse(readFileSync(resolve(root, 'node_modules/material/package.json'), 'utf8')) as {
    version: string; md3PreviewCommit?: string;
  };
  // The label's two cases, as the pages write them: production on the release the preview is built with, and one behind
  // it, as while a bump waits for its deploy.
  const [major, minor, patch] = installed.version.split('+')[0]!.split('-')[0]!.split('.').map(Number) as [number, number, number];
  const same = `${major}.${minor}.${patch}`;
  const behind = patch ? `${major}.${minor}.${patch - 1}` : minor ? `${major}.${minor - 1}.0` : `${major - 1}.0.0`;
  const labels = async (origin: string) => {
    const html = await (await fetch(`${origin}/`)).text();
    const at = html.indexOf('class="hero__release"');
    assert(at > 0, 'the home has its release switch');
    return ['latest', 'next'].map(id => {
      const button = [...html.slice(at).matchAll(/<m-button [^>]*>/g)].map(([tag]) => tag).find(tag => tag.includes(`data-release="${id}"`));
      return /aria-label="([^"]*)"/.exec(button ?? '')?.[1];
    });
  };
  // A build from source is the next minor's until its package says so (releases.ts, previewNumber); a release is its own.
  const source = installed.md3PreviewCommit !== undefined;
  assert.deepEqual(await labels(previewOrigin), [`Stable ${same}`, source ? `Preview ${major}.${minor + 1}` : 'Preview'], 'production on the preview\'s own release');
  const older = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: () => new Response(`<meta name="md3-release" content="material ${behind}">`, { headers: { 'content-type': 'text/html' } }) });
  const ahead = Bun.spawn(preview, { cwd: root, env: { ...env, MD3_PRODUCTION_ORIGIN: older.url.origin }, stdout: 'pipe', stderr: 'ignore' });
  const late = setTimeout(() => ahead.kill(), 30000);
  try {
    let output = '', origin: string | undefined;
    const reader = ahead.stdout.getReader();
    while (!origin) {
      const { value, done } = await reader.read();
      if (done) break;
      output += new TextDecoder().decode(value);
      origin = /md3\.io ready at (http:\/\/[^\s]+)/.exec(output)?.[1];
    }
    reader.releaseLock();
    assert(origin, `the preview ahead of production starts: ${output}`);
    assert.deepEqual(await labels(new URL(origin).origin), [`Stable ${behind}`, source && patch ? `Preview ${major}.${minor + 1}` : `Preview ${major}.${minor}`], 'production one release behind the preview');
  } finally { clearTimeout(late); ahead.kill('SIGTERM'); await ahead.exited; older.stop(true); }
  const runningVersion = installed.md3PreviewCommit
    ? `${installed.version}${installed.version.includes('+') ? '.' : '+'}${installed.md3PreviewCommit.slice(0, 8)}`
    : installed.version;
  for (const width of [1024, 390]) for (const mode of ['light', 'dark'] as const) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: mode });
    await context.addInitScript(({ mode, previewOrigin }) => {
      localStorage.setItem('md3-site-mode', mode);
      // Start each site with the opposite saved choice, including intercepted destinations.
      localStorage.setItem('md3-release', location.origin === previewOrigin || location.hostname === 'next.md3.io' ? 'latest' : 'next');
    }, { mode, previewOrigin });
    await context.route(/^https:\/\/(next\.)?md3\.io\//, async route => {
      const url = new URL(route.request().url());
      const origin = url.hostname === 'next.md3.io' ? previewOrigin : stable.url.origin;
      const response = await context.request.fetch(origin + url.pathname + url.search, { method: route.request().method() });
      await route.fulfill({ response });
    });
    // A loopback page switches to the local stable and preview ports, not to md3.io.
    await context.route(/^http:\/\/127\.0\.0\.1:430[01]\//, async route => {
      const url = new URL(route.request().url());
      const origin = url.port === '4301' ? previewOrigin : stable.url.origin;
      const response = await context.request.fetch(origin + url.pathname + url.search, { method: route.request().method() });
      await route.fulfill({ response });
    });
    const page = await context.newPage();
    const state = () => page.evaluate(() => {
      const chips = document.querySelector('m-chips.hero__release');
      if (chips) return { selected: [...chips.shadowRoot!.querySelectorAll('[part~="chip"][aria-selected="true"]')].map(el => el.getAttribute('data-value')),
        shown: [...chips.parentElement!.querySelectorAll<HTMLElement>('.doc-install__release')].filter(el => el.offsetParent).map(el => el.dataset.release) };
      const selected = document.querySelector('.hero__release [data-current]')?.getAttribute('data-release');
      return { selected: selected ? [selected] : [],
        shown: [...document.querySelectorAll<HTMLElement>('.home-hero__install .doc-install__release')].filter(el => el.offsetParent).map(el => el.dataset.release) };
    });
    // Phones show no install box on the home (the owner, 2026-12-11): the switch still selects, no command shows.
    const homeShown = (release: string) => width < 600 ? [] : [release];
    for (const [site, origin] of [['production', stable.url.origin], ['preview', previewOrigin]] as const) {
      const response = await page.goto(origin + '/');
      await page.waitForLoadState('networkidle'); await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.themeMode), mode);
      const selected = site === 'preview' ? 'next' : 'latest';
      assert.deepEqual(await state(), { selected: [selected], shown: homeShown(selected) }, `${site} ignores the old saved release`);
      assert.equal(await page.locator('.home-hero__install').evaluate(el => getComputedStyle(el).display === 'none'), width < 600, `${site}: the home install box shows from 600px only`);
      assert.equal(await page.locator('.next-preview-banner').count(), 0);
      if (site === 'preview') {
        assert.equal(response!.headers()['x-robots-tag'], 'noindex');
        const marker = await page.locator('meta[name="md3-preview"]').getAttribute('content') ?? '';
        const addons = installedPreviewAddons(root);
        assert.ok(marker.startsWith(`material ${runningVersion}${addons ? `; material-addons ${addons}` : ''}; next `), marker);
        assert.match(marker.split('; next ').at(-1) ?? '', /^[a-f0-9]{7,40}$/);
        assert.equal(await page.locator('.home-hero__preview-info').count(), 0);
        assert.equal((await page.locator('.hero__release [data-release="next"]').innerText()).trim(), switchVersion('next', previewNumber(runningVersion, releaseVersion('latest'))) ?? 'Preview');
        assert.equal(await page.locator('.site-footer').getByRole('link', { name: 'Report an issue' }).getAttribute('href'), 'https://github.com/floor/material/issues/new/choose');
      } else {
        assert.equal(await page.locator('meta[name="md3-preview"]').count(), 0);
        assert.equal(await page.locator('#release-toolbar').count(), 1);
        assert.equal(await page.locator('#release-toolbar-stable').getAttribute('selected'), '');
        assert.equal(await page.locator('#release-toolbar-preview').getAttribute('selected'), null);
        assert.equal(await page.getByRole('link', { name: 'Report an issue' }).count(), 0);
      }
      await page.screenshot({ path: `${artifacts}/${width}-${mode}-${site}-home.png` });
    }
    await page.goto(previewOrigin + '/components/button/');
    await page.waitForLoadState('networkidle'); await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.release), 'next', 'preview deep links ignore a saved Latest choice');
    assert.equal(await page.locator('[data-preview-label]').count(), 0, 'the rail and the header have no Preview label');
    const toolbar = page.locator('#release-toolbar');
    assert.equal(await toolbar.isVisible(), true, 'the preview toolbar is in the first settled view');
    assert.match(await page.locator('#release-toolbar-stable').getAttribute('aria-label') ?? '', /^Stable( |$)/);
    assert.match(await page.locator('#release-toolbar-preview').getAttribute('aria-label') ?? '', /^Preview( |$)/);
    assert.equal(await page.locator('#release-toolbar-preview').getAttribute('selected'), '');
    assert.equal(await page.locator('#release-toolbar-stable').getAttribute('selected'), null);
    assert.equal(await page.locator('#release-toolbar-stable').getAttribute('data-href'), 'http://127.0.0.1:4300/components/button/');
    const previewSearch = width >= 600 ? await page.locator('#site-primary-rail #search-trigger').boundingBox() : null;
    if (width >= 600) assert(previewSearch, 'search is in the preview rail');
    await page.screenshot({ path: `${artifacts}/${width}-${mode}-preview-deep.png` });
    await page.locator('.site-footer').scrollIntoViewIfNeeded();
    await page.locator('.site-footer').getByRole('link', { name: 'Report an issue' }).waitFor({ state: 'visible' });
    await page.screenshot({ path: `${artifacts}/${width}-${mode}-preview-footer.png` });
    await page.locator('#release-toolbar-stable').click();
    await page.waitForURL('http://127.0.0.1:4300/components/button/');
    await page.goto(stable.url.origin + '/components/button/'); await page.waitForLoadState('networkidle');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.release), 'latest', 'production deep links ignore a saved Preview choice');
    if (width >= 600) {
      const searchBox = await page.locator('#site-primary-rail #search-trigger').boundingBox();
      assert(previewSearch && searchBox && Math.abs(searchBox.x - previewSearch.x) < 2 && Math.abs(searchBox.y - previewSearch.y) < 2, 'preview rail search sits where stable does');
    }
    await page.goto(stable.url.origin + '/?site-check=1#hero-title'); await page.waitForLoadState('networkidle');
    await page.locator('.hero__release [data-release="next"]').click();
    await page.waitForURL('http://127.0.0.1:4301/?site-check=1#hero-title'); await page.waitForLoadState('networkidle');
    assert.deepEqual(await state(), { selected: ['next'], shown: homeShown('next') });
    await page.locator('.hero__release [data-release="latest"]').click();
    await page.waitForURL('http://127.0.0.1:4300/?site-check=1#hero-title'); await page.waitForLoadState('networkidle');
    assert.deepEqual(await state(), { selected: ['latest'], shown: homeShown('latest') });
    await page.goto(stable.url.origin + '/get-started/?site-check=1#install'); await page.waitForLoadState('networkidle');
    assert.deepEqual(await state(), { selected: ['latest'], shown: ['latest'] });
    await page.locator('m-chips.hero__release [part~="chip"][data-value="next"]').click();
    await page.waitForURL('http://127.0.0.1:4301/get-started/?site-check=1#install'); await page.waitForLoadState('networkidle');
    assert.deepEqual(await state(), { selected: ['next'], shown: ['next'] });
    await context.close();
  }
  // The Blog shows on the preview only, so its navigation is checked here: the content changes in place (the marker on
  // the window stays), and the rail marks the section on the list and on a post. From 1600px a docked drawer leaves too.
  for (const width of [1440, 1920]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    const warnings: string[] = [];
    page.on('console', message => { if (message.type() === 'warning' || message.type() === 'error') warnings.push(message.text()); });
    const rail = page.locator('#site-primary-rail m-navigation-rail');
    const visit = async (path: string, click: () => Promise<void>) => {
      const navigated = page.waitForFunction(path => location.pathname === path && (document.querySelector('#site-primary-rail m-navigation-rail') as HTMLElement & { value?: string } | null)?.value === '/blog/', path, { timeout: 15000 });
      await click();
      await navigated.catch(() => {});
      await page.waitForTimeout(500);
      assert.deepEqual({ path: new URL(page.url()).pathname, inPlace: await page.evaluate(() => 'md3Check' in window), rail: await rail.getAttribute('value') },
        { path, inPlace: true, rail: '/blog/' }, `${width}px: the blog opens in place and is marked in the rail (${warnings.join(' | ')})`);
    };
    for (const from of ['/', '/styles/', '/components/button/']) {
      await page.goto(previewOrigin + from); await page.waitForLoadState('networkidle');
      await page.evaluate(() => { Object.assign(window, { md3Check: true }); });
      await visit('/blog/', () => rail.locator('a[href="/blog/"]').click());
      const post = page.locator('.blog-index__main a[href^="/blog/"]').first();
      const href = await post.getAttribute('href');
      await visit(href!, () => post.click());
    }
    await context.close();
  }
  console.log('Preview site: no banner; own release and command before/after upgrades; cross-site switch preserves location; marker, footer, rail search and toolbar switch pass at 1024/390 in light/dark.');
} finally {
  clearTimeout(timeout); await browser?.close(); stable.stop(true); child.kill('SIGTERM'); await child.exited; await drain; await stderr;
}
