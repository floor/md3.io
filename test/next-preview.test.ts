import { describe, test, expect } from 'bun:test';
import { readFileSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { previewDecision } from '../src/server/preview-version';
import { isNewer } from '../src/server/releases';
import { installedPreviewAddons, loadPreviewMetadata, measuredMaterial, previewMarker, previewResponse, previewVersion, type PreviewMetadata } from '../src/server/next-preview';
import { releaseSiteUrl } from '../src/shared/release-site';
import { releaseVersion, setPreviewBuild } from '../src/server/releases';
import { handleRequest, createRequestHandler } from '../server';

// Ahead of any stable release: a preview behind it shows no number (releases.ts, previewNumber).
const metadata: PreviewMetadata = { version: '99.18.0-next.10', published: '2026-12-06T09:00:00.000Z', gitHead: 'a'.repeat(40), sha: '123abcd' };
const preview = createRequestHandler(metadata);
const request = (path: string, method = 'GET') => new Request(`http://localhost${path}`, { method });

describe('the release the size table must match', () => {
  const site = () => {
    const root = mkdtempSync(join(tmpdir(), 'md3-measured-'));
    mkdirSync(join(root, 'node_modules'));
    return root;
  };
  const write = (dir: string, manifest: object) => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'material', ...manifest }));
  };

  test("is the npm package's own, linked or not", () => {
    const installed = site();
    write(join(installed, 'node_modules/material'), { version: '3.21.0' });
    expect(measuredMaterial(installed, 'latest')).toBe('3.21.0');
    const linked = site();
    write(join(linked, 'package'), { version: '3.21.0' });
    symlinkSync(join(linked, 'package'), join(linked, 'node_modules/material'), 'dir');
    expect(measuredMaterial(linked, 'latest')).toBe('3.21.0');
  });

  test('is none for a build from source: a linked checkout, a source package, the preview', () => {
    const linked = site();
    const checkout = join(linked, 'material');
    write(checkout, { version: '3.22.0' });
    for (const args of [['init', '-q'], ['add', '.'], ['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '-m', 'x']]) {
      expect(Bun.spawnSync(['git', '-C', checkout, ...args]).exitCode).toBe(0);
    }
    symlinkSync(checkout, join(linked, 'node_modules/material'), 'dir');
    expect(measuredMaterial(linked, 'latest')).toBeUndefined();
    const built = site();
    write(join(built, 'node_modules/material'), { version: '3.22.0', md3PreviewCommit: 'a'.repeat(40) });
    expect(measuredMaterial(built, 'latest')).toBeUndefined();
    const npm = site();
    write(join(npm, 'node_modules/material'), { version: '3.22.0' });
    expect(measuredMaterial(npm, 'next')).toBeUndefined();
  });
});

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
  test('the in-place updater leaves a managed preview release alone', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'md3-preview-release-'));
    const sha = 'a'.repeat(40);
    const releases = join(dir, 'md3.io-next-releases');
    const target = join(releases, sha);
    const live = join(dir, 'md3.io-next');
    mkdirSync(target, { recursive: true });
    writeFileSync(join(releases, `.${sha}.ready`), 'built\n');
    symlinkSync(target, live);
    const child = Bun.spawn(['bash', 'scripts/preview-next.sh'], {
      env: { ...process.env, DRY_RUN: '1', PREVIEW_DIR: live }, stdout: 'pipe', stderr: 'pipe',
    });
    const [code, out, error] = await Promise.all([child.exited, new Response(child.stdout).text(), new Response(child.stderr).text()]);
    expect(code).toBe(0);
    expect(error).toBe('');
    expect(out.trim()).toBe('skip: preview is managed by release switching');
  });
  test('proper SemVer prerelease ordering and invalid registry text', () => {
    const sha = 'b'.repeat(40);
    expect(previewDecision('3.18.0-next.10', '3.18.0-next.9', sha).tag).toBe('next');
    expect(previewDecision('3.18.0-2', '3.18.0-a', sha).tag).toBe('latest');
    expect(previewDecision('3.18.0-a', '3.18.0-2', sha).tag).toBe('next');
    expect(previewDecision('3.18.0-a.1', '3.18.0-a', sha).tag).toBe('next');
    for (const bad of ['3.18.0-next.01', '3.18.0-next.1\nbun run other', '--help', '3.18.0+']) expect(() => previewDecision(bad, '3.17.2', sha)).toThrow();
  });
  test('release site links preserve the path, query and fragment', () => {
    expect(releaseSiteUrl('latest', 'http://localhost:4301/components/button/?framework=react#code')).toBe('http://localhost:4300/components/button/?framework=react#code');
    expect(releaseSiteUrl('next', 'http://127.0.0.1:4300/get-started/?x=1#install')).toBe('http://127.0.0.1:4301/get-started/?x=1#install');
    expect(releaseSiteUrl('next', 'https://md3.io/components/button/?framework=react#code')).toBe('https://next.md3.io/components/button/?framework=react#code');
    expect(releaseSiteUrl('latest', 'https://next.md3.io/get-started/?x=1#install')).toBe('https://md3.io/get-started/?x=1#install');
    expect(isNewer('3.18.0-2', '3.18.0-a')).toBe(false);
  });
});

describe('opt-in preview responses', () => {
  test('the running version is escaped in the hero release button', async () => {
    const handler = createRequestHandler({ ...metadata, version: '3.18.0-next.1<img src=x onerror=alert(1)>' });
    const body = await (await handler(request('/'))).text();
    expect(body).toContain('3.18.0-next.1&lt;img src=x onerror=alert(1)&gt;');
    expect(body).not.toContain('<img src=x onerror=alert(1)>');
  });
  test('the release switches write the preview as its minor alone and Stable in full; the marker and the release toolbar name the full build', async () => {
    for (const version of ['99.18.0+9fe6802d', '99.18.0-next.12']) try {
      const handler = createRequestHandler({ ...metadata, version });
      setPreviewBuild(version);
      const home = await (await handler(request('/'))).text(), start = await (await handler(request('/get-started/'))).text();
      expect(home).toContain(`content="material ${version}; next 123abcd"`);
      expect(home).toContain(`aria-label="Preview ${version}"`);
      expect(home).toContain(`>${releaseVersion('latest')}</m-button>`);
      expect(home).toMatch(/<m-button[^>]*aria-label="Stable \d+\.\d+\.\d+"/);
      expect(home).toMatch(/<m-button[^>]*aria-label="Preview 99\.18"/);
      for (const written of [/<div class="hero__release"[^]*?<\/m-toolbar>/.exec(home), /<m-chips[^>]*hero__release[^]*?<\/m-chips>/.exec(start)]) {
        expect(written?.[0]).toContain('99.18');
        expect(written?.[0]).not.toContain('99.18.0');
        expect(written?.[0]).toContain(releaseVersion('latest')!);
      }
    } finally { setPreviewBuild(undefined); }
  });
  test('preview pages have a stable identity but no banner; shell pages have a footer link', async () => {
    for (const path of ['/', '/get-started/', '/components/button/', '/components/button/develop/', '/preview/button/', '/not-a-page/']) {
      const body = await (await preview(request(path))).text();
      expect(body.match(/<meta name="md3-preview"/g)?.length, path).toBe(1);
      expect(body).toContain('<meta name="md3-preview" content="material 99.18.0-next.10; next 123abcd">');
      expect(body).not.toContain('next-preview-banner');
      expect(body).not.toContain('data-next-preview');
      if (!path.startsWith('/preview/')) {
        expect(body).toContain('data-navigation-shell="site-v1" data-release="next"');
        expect(body).not.toContain("localStorage.getItem('md3-release')");
        expect(body).not.toContain('data-preview-label');
        expect(body).toContain('https://github.com/floor/material/issues/new/choose');
        expect(body).toContain(`rel="canonical" href="https://md3.io${path}"`);
      }
      if (path === '/') {
        expect(body).toContain('99.18.0-next.10');
        expect(body).toContain('data-site-release="next"');
        expect(body).toContain('data-release="next"');
        expect(body).toContain('doc-install__release--default" data-release="next"');
        expect(body).not.toContain('home-hero__preview-info');
        expect(body).not.toContain('6 Dec 2026');
      }
    }
  });
  test('request-scoped preview metadata never leaks into production or the cached rail', async () => {
    for (let i = 0; i < 3; i++) {
      const [next, stable] = await Promise.all([preview(request('/components/button/')), handleRequest(request('/components/button/'))]);
      const nextBody = await next.text(), stableBody = await stable.text();
      expect(nextBody).not.toContain('data-preview-label');
      expect(stableBody).not.toContain('data-preview-label');
      expect(stableBody).not.toContain('name="md3-preview"');
      expect(stableBody).not.toContain('Report an issue');
      expect(stableBody).toContain('data-navigation-shell="site-v1" data-release="latest"');
      expect(stableBody).not.toContain("localStorage.getItem('md3-release')");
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
    if (pkg.md3PreviewCommit) {
      expect(calls).toBe(0);
      expect(value?.gitHead).toBe(pkg.md3PreviewCommit);
      const label = `${pkg.version}${pkg.version.includes('+') ? '.' : '+'}${pkg.md3PreviewCommit.slice(0, 8)}`;
      expect(value?.version).toBe(label);
      // The add-ons label is whatever this install defines, read the way the
      // server reads it: a from-source add-ons carries its source commit, and
      // an npm add-ons the reader cannot name defines none.
      const addonsLabel = installedPreviewAddons(resolve(import.meta.dir, '..'));
      expect(value?.addons).toBe(addonsLabel);
      expect(previewMarker(value!)).toBe(`<meta name="md3-preview" content="material ${label}; ${addonsLabel ? `material-addons ${addonsLabel}; ` : ''}next ${value!.sha}">`);
      return;
    }
    expect(calls).toBe(1);
    expect(value?.version).toBe(pkg.version);
    expect(value?.addons).toBe(installedPreviewAddons(resolve(import.meta.dir, '..')));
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

test('home site selection does not follow a saved or refreshed npm dist-tag', async () => {
  const { refreshReleases } = await import('../src/server/releases');
  const originalFetch = globalThis.fetch;
  let next = '3.18.0-next.10';
  globalThis.fetch = Object.assign(async () => Response.json({ latest: '3.17.2', next }), { preconnect: originalFetch.preconnect });
  try {
    for (const version of ['3.18.0-next.10', '3.17.2']) {
      next = version; await refreshReleases();
      const stable = await (await handleRequest(request('/'))).text();
      const nextBody = await (await preview(request('/'))).text();
      expect(stable).toContain('data-site-release="latest"');
      expect(stable).not.toContain('See the site on this version');
      expect(nextBody).toContain('data-site-release="next"');
      expect(nextBody).toContain('>99.18</m-button>');
    }
  } finally { globalThis.fetch = originalFetch; }
});

describe('previewVersion', () => {
  test('a local build of the next branch names npm\'s matching prerelease', () => {
    expect(previewVersion('3.19.0', '3.19.0-next.1')).toBe('3.19.0-next.1');
  });
  test('an installed prerelease, another base or no tag keeps the installed version', () => {
    expect(previewVersion('3.19.0-next.1', '3.19.0-next.2')).toBe('3.19.0-next.1');
    expect(previewVersion('3.19.0', '3.20.0-next.0')).toBe('3.19.0');
    expect(previewVersion('3.19.0', '3.19.0')).toBe('3.19.0');
    expect(previewVersion('3.19.0', undefined)).toBe('3.19.0');
  });
});
