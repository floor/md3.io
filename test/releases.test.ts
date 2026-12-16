import { expect, test } from 'bun:test';
import { fetchPreviewVersion, parsePreviewVersion, refreshReleases, releaseVersion } from '../src/server/releases';
import { previewToolbar } from '../src/server/preview-toolbar';

const marker = (version: string) => `<meta name="md3-preview" content="material ${version}; next e0eff73c">`;
const fetcher = (fn: (url: string, init?: RequestInit) => Promise<Response>): typeof fetch =>
  Object.assign((url: Parameters<typeof fetch>[0], init?: RequestInit) => fn(String(url), init), { preconnect: fetch.preconnect });

test('preview marker accepts build metadata and ignores unrelated page text', async () => {
  expect(await parsePreviewVersion(marker('3.20.0+51270e57'))).toBe('3.20.0+51270e57');
  expect(await parsePreviewVersion("<meta content='material 3.20.0+51270e57; next e0eff73c' name='md3-preview'>")).toBe('3.20.0+51270e57');
  expect(await parsePreviewVersion('<p>material 3.20.0+51270e57</p><meta name="other" content="material 3.20.0; next abc">')).toBeUndefined();
  expect(await parsePreviewVersion(`<script>${marker('3.20.0')}</script>`)).toBeUndefined();
  for (const version of ['03.20.0', '3.20.0-next.01', '3.20.0+', '3.20.0<img>', '3.20.0\n']) {
    expect(await parsePreviewVersion(marker(version))).toBeUndefined();
  }
});

test('preview fetch aborts after five seconds', async () => {
  const started = performance.now();
  const value = await fetchPreviewVersion(fetcher(async (url, init) => {
    expect(url).toBe('https://next.md3.io/');
    const signal = init?.signal;
    expect(signal).toBeInstanceOf(AbortSignal);
    return await new Promise<Response>((_, reject) => {
      signal!.addEventListener('abort', () => reject(signal!.reason), { once: true });
    });
  }));
  expect(value).toBeUndefined();
  expect(performance.now() - started).toBeGreaterThanOrEqual(4900);
}, 7000);

test('release refresh uses deployed Preview, preserves it on failures, and keeps Stable on npm', async () => {
  let page = '<html>no marker</html>';
  let npmNext = '3.20.0-next.8';
  let npmLatest = '3.19.0';
  let failNpm = false;
  let failPreview = false;
  let changed = 0;
  const read = fetcher(async (url) => {
    if (url === 'https://next.md3.io/') {
      if (failPreview) throw new Error('offline');
      return new Response(page);
    }
    expect(url).toBe('https://registry.npmjs.org/-/package/material/dist-tags');
    if (failNpm) return new Response('unavailable', { status: 503 });
    return Response.json({ latest: npmLatest, next: npmNext });
  });
  const refresh = () => refreshReleases(() => { changed++; }, read);
  await refresh();
  expect(releaseVersion('next')).toBe(npmNext);
  expect(releaseVersion('latest')).toBe(npmLatest);
  page = marker('3.20.0+51270e57');
  await refresh();
  expect(releaseVersion('next')).toBe('3.20.0+51270e57');
  expect(changed).toBe(2);
  const toolbar = previewToolbar('https://md3.io/', 'latest');
  expect(toolbar).toContain('aria-label="Preview 3.20.0+51270e57"');
  expect(toolbar).toContain('text="Preview 3.20.0+51270e57"');
  expect(toolbar).not.toContain(npmNext);
  npmNext = '3.20.0-next.9';
  for (const body of ['no marker', marker('invalid')]) {
    page = body;
    await refresh();
    expect(releaseVersion('next')).toBe('3.20.0+51270e57');
  }
  failPreview = true;
  npmLatest = '3.19.1';
  await refresh();
  expect(releaseVersion('next')).toBe('3.20.0+51270e57');
  expect(releaseVersion('latest')).toBe(npmLatest);
  expect(changed).toBe(3);
  failPreview = false;
  failNpm = true;
  page = marker('3.20.0+abcdef12');
  await refresh();
  expect(releaseVersion('next')).toBe('3.20.0+abcdef12');
  expect(releaseVersion('latest')).toBe(npmLatest);
  expect(changed).toBe(4);
});
