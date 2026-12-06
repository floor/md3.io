import { chromium, type Page } from 'playwright';
import { handleRequest } from '../server';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { openSettings } from '../scripts/panel-driver';

/** Build the preview and its configuration client against the same current state model. */
export async function sceneBrowser(run: (page: Page) => Promise<void>) {
  const build = await Bun.build({ entrypoints: ['preview', 'playground'].map(name => resolve(`src/client/${name}.ts`)), target: 'browser', minify: true,
    plugins: [{ name: 'scene-lifecycle', setup(builder) {
      builder.onResolve({ filter: /(?:^|\/)page-lifecycle$/ }, () => ({ path: '/dist/page-lifecycle.js', external: true }));
    } }],
  });
  if (!build.success) throw new Error(build.logs.join('\n'));
  let server: ReturnType<typeof Bun.serve> | undefined;
  for (let port = 4320; port <= 4329; port++) {
    try {
      server = Bun.serve({ port, hostname: '127.0.0.1', fetch: request => {
        const entry = new URL(request.url).pathname.match(/^\/dist\/(preview|playground)(?:\.[a-f0-9]{10})?\.js$/)?.[1];
        const script = entry && build.outputs.find(output => output.path.endsWith(`/${entry}.js`));
        return script ? new Response(script, { headers: { 'Content-Type': 'text/javascript' } }) : handleRequest(request);
      } });
      break;
    } catch (error) { if ((error as { code?: string }).code !== 'EADDRINUSE') throw error; }
  }
  if (!server) throw new Error('No free scene review port in 4320–4329');
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    browser = await chromium.launch();
    const page = await browser.newPage({ baseURL: server.url.origin, viewport: { width: 1024, height: 900 } });
    // The full suite runs these beside 70 other files.
    page.setDefaultTimeout(90000);
    page.on('pageerror', error => console.error(`Scene page error: ${error.message}`));
    page.on('response', response => { if (response.status() >= 400) console.error(`Scene response: ${response.status()} ${response.url()}`); });
    await run(page);
  } finally { try { await browser?.close(); } finally { await server.stop(true); } }
}

export async function openScene(page: Page, slug: string, scenario?: string) {
  await page.goto(`/components/${slug}/playground/${scenario ? `?scenario=${scenario}` : ''}`);
  // Select can immediately report its initial selection over the transient Ready text.
  // Exercise the parent's actual controls before interacting with the frame.
  await openSettings(page);
  await page.locator('#settings-toggle').click();
  await page.locator('.playground--material[data-settings-open]').waitFor({ state: 'hidden' });
  await page.frameLocator('#preview').locator('#stage > *').first().waitFor();
  await page.waitForTimeout(1000);
  return page.frameLocator('#preview');
}

export async function captureScene(page: Page, slug: string, scenario: string, width: number) {
  if (!process.env.SCENE_CAPTURES) return;
  const directory = resolve(process.env.SCENE_CAPTURES, slug);
  mkdirSync(directory, { recursive: true });
  await page.locator('.playground--material').scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${directory}/${scenario}-${width}.png` });
}
