import { chromium, type Page } from 'playwright';
import { handleRequest } from '../server';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

/** Build only the changed preview entry; all other assets use the existing site build. */
export async function sceneBrowser(run: (page: Page) => Promise<void>) {
  const build = await Bun.build({ entrypoints: [resolve('src/client/preview.ts')], target: 'browser', minify: true });
  if (!build.success) throw new Error(build.logs.join('\n'));
  const script = build.outputs.find(output => output.path.endsWith('.js'))!;
  let server: ReturnType<typeof Bun.serve> | undefined;
  for (let port = 4320; port <= 4329; port++) {
    try {
      server = Bun.serve({ port, hostname: '127.0.0.1', fetch: request =>
        /^\/dist\/preview(?:\.[a-f0-9]{10})?\.js$/.test(new URL(request.url).pathname)
          ? new Response(script, { headers: { 'Content-Type': 'text/javascript' } }) : handleRequest(request) });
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
  await page.waitForFunction(() => [...document.querySelectorAll('[role="status"]')].some(el => el.textContent?.includes('Ready to try')));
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
