// The full playground's output and each Overview figure's framework samples.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { PLAYGROUND_PAGES } from '../src/server/component-properties';
import { FRAMEWORKS } from '../src/shared/frameworks';
import { assertPropertySamples, defaultSample } from './theme-samples';

const { handleRequest } = await import(process.env.SAMPLE_SERVER_SOURCE ?? '../server');
const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const base = server.url.href.replace(/\/$/, '');
const browser = await chromium.launch();
let full = 0;
let snippets = 0;
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  for (const mode of ['light', 'dark'] as const) {
    for (const slug of PLAYGROUND_PAGES) {
      if (!process.env.SAMPLE_ONLY_FIGURES) {
        await page.goto(`${base}/components/${slug}/playground/?theme=baseline&mode=${mode}`);
        await page.waitForFunction(() => !!document.getElementById('generated-code')?.textContent);
        for (const { id } of FRAMEWORKS) {
          await page.locator('m-chips.framework-chips').evaluate((host, framework) =>
            host.dispatchEvent(new CustomEvent('change', { detail: { value: framework }, bubbles: true })), id);
          const code = await page.locator('#generated-code').textContent();
          assert.equal(code, defaultSample(slug, mode, id), `served ${slug}/${mode}/${id}`);
          full += 1;
        }
      }

      await page.goto(`${base}/components/${slug}/?theme=baseline&mode=${mode}`);
      await page.locator('[data-playground-fitted]').first().waitFor({ state: 'attached' });
      const samples = assertPropertySamples(await page.content(), `${slug}/${mode}`);
      snippets += samples;
      console.log(`Samples ${slug}/${mode}: ${samples} property snippets across all frameworks.`);
    }
  }
  await context.close();
  console.log(`Samples: ${full} served full examples match the generator, ${snippets} property snippets hold no theme.`);
} finally {
  await browser.close();
  server.stop(true);
}
