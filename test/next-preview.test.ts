import { describe, test, expect } from 'bun:test';
import { readFileSync, mkdtempSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { previewDecision } from '../src/server/preview-version';
import { previewSiteLink, isNewer } from '../src/server/releases';
import { loadPreviewMetadata, previewResponse, type PreviewMetadata } from '../src/server/next-preview';
import { handleRequest, createRequestHandler } from '../server';

const metadata: PreviewMetadata = { version: '3.18.0-next.10', published: '2026-12-06T09:00:00.000Z', gitHead: 'a'.repeat(40), sha: '123abcd' };
const preview = createRequestHandler(metadata);
const request = (path: string, method = 'GET') => new Request(`http://localhost${path}`, { method });

describe('preview update decision', () => {
  test('the shell refuses unsafe paths and production aliases even in dry run', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'md3-preview-'));
    symlinkSync(process.cwd(), join(dir, 'md3.io-next'));
    for (const path of ['/home/floor/md3.io', '/home/floor/../floor/md3.io-next', '/home/floor/md3.io-next\nother', join(dir, 'md3.io-next')]) {
      const process = Bun.spawn(['bash', 'scripts/preview-next.sh'], { env: { ...globalThis.process.env, DRY_RUN: '1', PREVIEW_DIR: path }, stdout: 'pipe', stderr: 'pipe' });
      const [code, out, error] = await Promise.all([process.exited, new Response(process.stdout).text(), new Response(process.stderr).text()]);
      expect(code).not.toBe(0);
      expect(out).not.toContain('git reset');
      expect(error).toContain('Preview failed:');
    }
  });
  test('the three stop cases and a new preview', () => {
    expect(previewDecision('3.18.0', '3.17.2').reason).toBe('next is not a prerelease');
    expect(previewDecision('3.17.2-next.1', '3.17.2').reason).toBe('next is not newer than latest');
    expect(previewDecision('3.18.0-next.10', '3.17.2', '3.18.0-next.10\n').reason).toBe('next is already running');
    expect(previewDecision('3.18.0-next.10', '3.17.2').build).toBe(true);
  });
  test('proper SemVer prerelease ordering, numeric identifiers and invalid registry text', () => {
    expect(previewDecision('3.18.0-next.10', '3.18.0-next.9').build).toBe(true);
    expect(previewDecision('3.18.0-2', '3.18.0-a').build).toBe(false);
    expect(previewDecision('3.18.0-a', '3.18.0-2').build).toBe(true);
    expect(previewDecision('3.18.0-a.1', '3.18.0-a').build).toBe(true);
    for (const bad of ['3.18.0-next.01', '3.18.0-next.1\nbun run other', '--help', '3.18.0+']) expect(() => previewDecision(bad, '3.17.2')).toThrow();
  });
  test('only an ahead release offers the home preview link', () => {
    expect(previewSiteLink('3.18.0-next.1', '3.17.2')).toContain('href="https://next.md3.io/"');
    expect(previewSiteLink('3.18.0-next.1', '3.17.2')).toContain('data-release="next"');
    for (const next of ['3.17.2', '3.17.2-next.1', '3.16.0-next.1']) expect(previewSiteLink(next, '3.17.2')).toBe('');
    expect(isNewer('3.18.0-2', '3.18.0-a')).toBe(false);
  });
});

describe('opt-in preview responses', () => {
  test('each kind of HTML page has one material banner; canonicals remain production', async () => {
    for (const path of ['/', '/get-started/', '/components/button/', '/components/button/develop/', '/preview/button/', '/not-a-page/']) {
      const response = await preview(request(path));
      const body = await response.text();
      expect(body.match(/<aside aria-label="Material next preview">/g)?.length, path).toBe(1);
      expect(body).toContain('<m-card');
      expect(body).toContain('Preview: material 3.18.0-next.10');
      expect(body).toContain('6 Dec 2026');
      expect(body).toContain(`https://github.com/floor/material/commit/${'a'.repeat(40)}`);
      expect(body).toContain('md3.io main 123abcd');
      expect(body).toContain('https://github.com/floor/material/issues/new/choose');
      if (!path.startsWith('/preview/')) expect(body).toContain(`rel="canonical" href="https://md3.io${path}"`);
    }
  });
  test('robots denies crawling and the sitemap is absent, including HEAD', async () => {
    expect(await (await preview(request('/robots.txt'))).text()).toBe('User-agent: *\nDisallow: /\n');
    for (const method of ['GET', 'HEAD']) expect((await preview(request('/sitemap.xml', method))).status).toBe(404);
  });
  test('all responses carry noindex: assets, APIs, redirects, failures and HEAD too', async () => {
    for (const [path, method] of [['/', 'HEAD'], ['/robots.txt', 'GET'], ['/sitemap.xml', 'GET'], ['/api/search?q=button', 'GET'], ['/favicon.svg', 'GET'], ['/favicon-missing.png', 'GET'], ['/get-started', 'GET'], ['/components/top-app-bar/', 'GET'], ['/%ZZ', 'GET'], ['/.env', 'GET'], ['/', 'POST']]) {
      const response = await preview(request(path!, method));
      expect(response.headers.get('X-Robots-Tag'), `${method} ${path}`).toBe('noindex');
      if (method === 'HEAD') expect(await response.text()).toBe('');
    }
  });
  test('unset mode makes no registry request and preserves production response bytes and headers', async () => {
    let calls = 0;
    const fetcher = Object.assign(async () => { calls++; throw new Error('must not fetch'); }, { preconnect: fetch.preconnect });
    expect(await loadPreviewMetadata(undefined, fetcher)).toBeNull();
    expect(await loadPreviewMetadata('other', fetcher)).toBeNull();
    expect(calls).toBe(0);
    for (const path of ['/', '/get-started/', '/components/button/', '/robots.txt', '/sitemap.xml', '/missing/']) {
      const original = await handleRequest(request(path));
      const before = original.clone();
      const result = await previewResponse(original, null);
      expect(result).toBe(original);
      expect(result.status).toBe(before.status);
      expect([...result.headers]).toEqual([...before.headers]);
      expect(await result.arrayBuffer()).toEqual(await before.arrayBuffer());
      if (result.headers.get('Content-Type')?.startsWith('text/html')) expect(await (await handleRequest(request(path))).text()).not.toContain('next-preview-banner');
    }
  });
  test('publish time is read once per metadata load; absent package gitHead stays absent', async () => {
    const pkg = JSON.parse(readFileSync(new URL('../node_modules/material/package.json', import.meta.url), 'utf8'));
    let calls = 0;
    const fetcher = Object.assign(async () => { calls++; return Response.json({ time: { [pkg.version]: metadata.published } }); }, { preconnect: fetch.preconnect });
    const value = await loadPreviewMetadata('next', fetcher);
    expect(calls).toBe(1);
    expect(value?.version).toBe(pkg.version);
    expect(value?.published).toBe(metadata.published);
    if (!pkg.gitHead) expect(value?.gitHead).toBeUndefined();
    const handler = createRequestHandler(value);
    await handler(request('/')); await handler(request('/get-started/'));
    expect(calls).toBe(1);
  });
});

// Exercise the actual parsed block while replacing its operational body with a
// self-rewrite and continuation. A line-by-line script would read the replacement.
test('updater continues from its parsed block after its file is replaced', async () => {
  const { writeFileSync } = await import('node:fs');
  const dir = mkdtempSync(join(tmpdir(), 'md3-preview-self-reset-'));
  const file = join(dir, 'preview-next.sh');
  const source = readFileSync(new URL('../scripts/preview-next.sh', import.meta.url), 'utf8');
  const open = source.indexOf('\n{\n');
  const close = source.lastIndexOf('\n}');
  expect(open).toBeGreaterThan(0);
  expect(close).toBeGreaterThan(open);
  writeFileSync(file, source.slice(0, open + 3) + '\nprintf "broken replacement\\n" > "$1"\nprintf "continued through reload and record\\n"\nexit 0\n' + source.slice(close));
  const child = Bun.spawn(['bash', file, file], { stdout: 'pipe', stderr: 'pipe' });
  const [code, out, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
  expect(code).toBe(0);
  expect(error).toBe('');
  expect(out).toBe('continued through reload and record\n');
  expect(readFileSync(file, 'utf8')).toBe('broken replacement\n');
});

test('home link follows a refreshed registry without a page cache', async () => {
  const { refreshReleases } = await import('../src/server/releases');
  const originalFetch = globalThis.fetch;
  let next = '3.18.0-next.10';
  globalThis.fetch = Object.assign(async () => Response.json({ latest: '3.17.2', next }), { preconnect: originalFetch.preconnect });
  try {
    await refreshReleases();
    expect(await (await handleRequest(request('/'))).text()).toContain('See the site on this version');
    next = '3.17.2';
    await refreshReleases();
    expect(await (await handleRequest(request('/'))).text()).not.toContain('See the site on this version');
  } finally { globalThis.fetch = originalFetch; }
});
