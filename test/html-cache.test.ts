import { afterEach, describe, expect, test } from 'bun:test';
import { createRequestHandler } from '../server';
import { HtmlCache, isCacheableHtmlResponse } from '../src/server/html-cache';

const originalPort = process.env.MD3_LIVE_RELOAD_PORT;

afterEach(() => {
  if (originalPort === undefined) delete process.env.MD3_LIVE_RELOAD_PORT;
  else process.env.MD3_LIVE_RELOAD_PORT = originalPort;
});

describe('in-memory HTML cache', () => {
  test('serves identical bytes on the second request without rendering again', async () => {
    delete process.env.MD3_LIVE_RELOAD_PORT;
    let renders = 0;
    const handle = createRequestHandler(null, { onRender: () => { renders++; } });

    const first = await handle(new Request('http://localhost/components/button/'));
    const firstBytes = new Uint8Array(await first.arrayBuffer());
    expect(first.status).toBe(200);
    expect(renders).toBe(1);

    const second = await handle(new Request('http://localhost/components/button/'));
    const secondBytes = new Uint8Array(await second.arrayBuffer());
    expect(second.status).toBe(200);
    expect(renders).toBe(1);
    expect(secondBytes).toEqual(firstBytes);
    expect(second.headers.get('Content-Type')).toBe(first.headers.get('Content-Type'));
    expect(second.headers.get('Cache-Control')).toBe(first.headers.get('Cache-Control'));
  });

  test('never caches when MD3_LIVE_RELOAD_PORT is set (dev server)', async () => {
    process.env.MD3_LIVE_RELOAD_PORT = '4301';
    let renders = 0;
    const handle = createRequestHandler(null, { onRender: () => { renders++; } });

    await handle(new Request('http://localhost/components/button/'));
    await handle(new Request('http://localhost/components/button/'));
    expect(renders).toBe(2);
  });

  test('never caches /api/search', async () => {
    delete process.env.MD3_LIVE_RELOAD_PORT;
    let renders = 0;
    const handle = createRequestHandler(null, { onRender: () => { renders++; } });

    const first = await handle(new Request('http://localhost/api/search?q=button'));
    const second = await handle(new Request('http://localhost/api/search?q=button'));
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(renders).toBe(2);
  });

  test('does not cache unknown query parameters, but caches allowed query parameters (?framework=react, ?theme=ocean)', async () => {
    delete process.env.MD3_LIVE_RELOAD_PORT;
    let renders = 0;
    const handle = createRequestHandler(null, { onRender: () => { renders++; } });

    await handle(new Request('http://localhost/components/button/?utm_source=test'));
    await handle(new Request('http://localhost/components/button/?utm_source=test'));
    expect(renders).toBe(2);

    await handle(new Request('http://localhost/components/button/?framework=react'));
    await handle(new Request('http://localhost/components/button/?framework=react'));
    expect(renders).toBe(3);

    await handle(new Request('http://localhost/styles/themes/?theme=ocean'));
    await handle(new Request('http://localhost/styles/themes/?theme=ocean'));
    expect(renders).toBe(4);
  });

  test('serves HEAD hits with no body and the same headers as GET', async () => {
    delete process.env.MD3_LIVE_RELOAD_PORT;
    let renders = 0;
    const handle = createRequestHandler(null, { onRender: () => { renders++; } });

    const getRes = await handle(new Request('http://localhost/'));
    expect(getRes.status).toBe(200);
    expect(renders).toBe(1);

    const headRes = await handle(new Request('http://localhost/', { method: 'HEAD' }));
    expect(headRes.status).toBe(200);
    expect(renders).toBe(1);
    expect((await headRes.arrayBuffer()).byteLength).toBe(0);
    expect(headRes.headers.get('Content-Type')).toBe(getRes.headers.get('Content-Type'));
    expect(headRes.headers.get('Cache-Control')).toBe(getRes.headers.get('Cache-Control'));
  });

  test('caches 404 HTML and preview HTML with preview headers/marker intact, and skips redirects and no-cache/no-store', async () => {
    delete process.env.MD3_LIVE_RELOAD_PORT;
    let renders = 0;
    const handle = createRequestHandler(
      { version: '3.18.0-alpha.1', sha: 'abc1234' },
      { onRender: () => { renders++; } },
    );

    const notFound1 = await handle(new Request('http://localhost/does-not-exist/'));
    const notFound2 = await handle(new Request('http://localhost/does-not-exist/'));
    expect(notFound1.status).toBe(404);
    expect(notFound2.status).toBe(404);
    expect(notFound2.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(await notFound2.text()).toContain('name="md3-preview"');
    expect(renders).toBe(1);

    // Redirects are not cached.
    const r1 = await handle(new Request('http://localhost/components/button'));
    const r2 = await handle(new Request('http://localhost/components/button'));
    expect(r1.status).toBe(308);
    expect(r2.status).toBe(308);
    expect(renders).toBe(3);

    expect(isCacheableHtmlResponse(new Response('<p>x</p>', { headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-cache' } }))).toBe(false);
    expect(isCacheableHtmlResponse(new Response('<p>x</p>', { headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' } }))).toBe(false);
  });

  test('evicts the oldest entries when exceeding maxBytes', () => {
    const cache = new HtmlCache(10);
    cache.set('/a/', { status: 200, headers: [], body: new Uint8Array(6) });
    cache.set('/b/', { status: 200, headers: [], body: new Uint8Array(6) });
    expect(cache.get('/a/')).toBeUndefined();
    expect(cache.get('/b/')).toBeDefined();
    expect(cache.bytes).toBe(6);
  });
});
