import { afterEach, describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { IMMUTABLE_CACHE } from '../src/server/assets';

const originalPort = process.env.MD3_LIVE_RELOAD_PORT;

afterEach(() => {
  if (originalPort === undefined) delete process.env.MD3_LIVE_RELOAD_PORT;
  else process.env.MD3_LIVE_RELOAD_PORT = originalPort;
});

describe('lazy playground code payloads', () => {
  test('Overview omits inline <pre> code blocks and serves versioned immutable JSON payloads', async () => {
    delete process.env.MD3_LIVE_RELOAD_PORT;
    const overview = await handleRequest(new Request('http://localhost/components/carousel/'));
    expect(overview.status).toBe(200);
    const html = await overview.text();
    expect(html).not.toContain('<pre class="playground__source"');
    expect(html).toContain('data-develop-href="/components/carousel/develop/"');

    const urls = [...html.matchAll(/data-code-url="([^"]+)"/g)].map(match => match[1]!);
    expect(urls.length).toBeGreaterThanOrEqual(7);
    for (const url of urls) {
      expect(url).toMatch(/^\/api\/playground-code\/carousel\/[a-z0-9-]+\.[a-f0-9]{10}\.json$/);
    }

    const res = await handleRequest(new Request(`http://localhost${urls[0]!}`));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(res.headers.get('Cache-Control')).toBe(IMMUTABLE_CACHE);
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    const data = await res.json() as { codes: { framework: string; html: string; options?: string }[] };
    expect(data.codes.length).toBe(12);
    expect([...new Set(data.codes.map(code => code.framework))]).toEqual(['vanilla', 'html', 'react', 'vue', 'svelte', 'solid']);
    expect([...new Set(data.codes.map(code => code.options))]).toEqual(['', 'loop']);

    const headRes = await handleRequest(new Request(`http://localhost${urls[0]!}`, { method: 'HEAD' }));
    expect(headRes.status).toBe(200);
    expect(headRes.headers.get('Cache-Control')).toBe(IMMUTABLE_CACHE);
    expect((await headRes.arrayBuffer()).byteLength).toBe(0);
  });

  test('uses no-cache on the dev server (MD3_LIVE_RELOAD_PORT set)', async () => {
    const overview = await handleRequest(new Request('http://localhost/components/carousel/'));
    const url = (await overview.text()).match(/data-code-url="([^"]+)"/)![1]!;
    process.env.MD3_LIVE_RELOAD_PORT = '4301';
    const res = await handleRequest(new Request(`http://localhost${url}`));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-cache');
  });

  test('serves current payload with no-cache when a known slug + codeId has a stale hash', async () => {
    delete process.env.MD3_LIVE_RELOAD_PORT;
    const overview = await handleRequest(new Request('http://localhost/components/carousel/'));
    const validUrl = (await overview.text()).match(/data-code-url="([^"]+)"/)![1]!;
    const staleUrl = validUrl.replace(/\.[a-f0-9]{10}\.json$/, '.0000000000.json');

    const current = await handleRequest(new Request(`http://localhost${validUrl}`));
    const stale = await handleRequest(new Request(`http://localhost${staleUrl}`));
    expect(stale.status).toBe(200);
    expect(stale.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(stale.headers.get('Cache-Control')).toBe('no-cache');
    expect(stale.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(await stale.text()).toBe(await current.text());

    const staleHead = await handleRequest(new Request(`http://localhost${staleUrl}`, { method: 'HEAD' }));
    expect(staleHead.status).toBe(200);
    expect(staleHead.headers.get('Cache-Control')).toBe('no-cache');
    expect((await staleHead.arrayBuffer()).byteLength).toBe(0);
  });

  test('returns 404 for unknown slug or unknown code id', async () => {
    delete process.env.MD3_LIVE_RELOAD_PORT;
    for (const path of [
      '/api/playground-code/not-a-component/property-variant-hero-code.0123456789.json',
      '/api/playground-code/carousel/no-such-figure-code.0123456789.json',
    ]) {
      const res = await handleRequest(new Request(`http://localhost${path}`));
      expect([path, res.status]).toEqual([path, 404]);
    }
  });
});
