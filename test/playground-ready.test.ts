import { expect, test } from 'bun:test';
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { handleRequest } from '../server';

/**
 * The playground parent and the preview iframe load as independent modules.
 * Verify the ready handshake settles in both load orders without hanging on
 * "Loading preview…".
 */
test('playground status reaches Ready to try whether preview or playground loads first', async () => {
  const build = await Bun.build({
    entrypoints: ['preview', 'playground'].map(name => resolve(`src/client/${name}.ts`)),
    target: 'browser',
    minify: true,
    plugins: [{
      name: 'ready-lifecycle',
      setup(builder) {
        builder.onResolve({ filter: /(?:^|\/)page-lifecycle$/ }, () => ({ path: '/dist/page-lifecycle.js', external: true }));
      },
    }],
  });
  if (!build.success) throw new Error(build.logs.join('\n'));

  let server: ReturnType<typeof Bun.serve> | undefined;
  for (let port = 4320; port <= 4329; port++) {
    try {
      server = Bun.serve({
        port,
        hostname: '127.0.0.1',
        fetch: request => {
          const entry = new URL(request.url).pathname.match(/^\/dist\/(preview|playground)(?:\.[a-f0-9]{10})?\.js$/)?.[1];
          const script = entry && build.outputs.find(output => output.path.endsWith(`/${entry}.js`));
          return script ? new Response(script, { headers: { 'Content-Type': 'text/javascript' } }) : handleRequest(request);
        },
      });
      break;
    } catch (error) { if ((error as { code?: string }).code !== 'EADDRINUSE') throw error; }
  }
  if (!server) throw new Error('No free port in 4320–4329');

  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ baseURL: server.url.origin, viewport: { width: 1024, height: 900 } });
    // The full suite runs these beside 70 other files.
    page.setDefaultTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));

    // Order 1: preview finishes rendering and posts md3:ready before playground.js loads.
    let releasePlayground!: () => void;
    const holdPlayground = new Promise<void>(resolveHold => { releasePlayground = resolveHold; });
    await page.route(/\/dist\/playground(?:\.[a-f0-9]{10})?\.js$/, async route => {
      await holdPlayground;
      await route.continue();
    });
    const nav1 = page.goto('/components/tabs/playground/?scenario=trip-planner', { waitUntil: 'domcontentloaded' });
    await page.frameLocator('#preview').locator('#stage > *').first().waitFor();
    await page.waitForTimeout(200);
    releasePlayground();
    await nav1;
    await page.waitForFunction(() => document.querySelector('#playground-status')?.textContent === 'Ready to try');
    await page.unroute(/\/dist\/playground(?:\.[a-f0-9]{10})?\.js$/);

    // Order 2: playground attaches its listener before preview.js loads.
    let releasePreview!: () => void;
    const holdPreview = new Promise<void>(resolveHold => { releasePreview = resolveHold; });
    await page.route(/\/dist\/preview(?:\.[a-f0-9]{10})?\.js$/, async route => {
      await holdPreview;
      await route.continue();
    });
    const nav2 = page.goto('/components/tabs/playground/?scenario=media-gallery', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#playground-status')?.textContent === 'Loading preview…');
    await page.waitForTimeout(200);
    releasePreview();
    await nav2;
    await page.waitForFunction(() => document.querySelector('#playground-status')?.textContent === 'Ready to try');
    await page.unroute(/\/dist\/preview(?:\.[a-f0-9]{10})?\.js$/);

    expect(errors).toEqual([]);
  } finally {
    try { await browser?.close(); } finally { await server.stop(true); }
  }
}, 180000);
