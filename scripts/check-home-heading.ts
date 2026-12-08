import assert from 'node:assert/strict';
import type { Browser } from 'playwright';

/** Hold fonts and modules so the fallback face is measured before the real face. */
export async function checkHomeHeading(browser: Browser, origin: string, engine: string) {
  for (const width of [320, 360, 375, 390, 600, 840, 960, 1024, 1200, 1440, 1920]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', hasTouch: true });
    const page = await context.newPage();
    const pending = Promise.withResolvers<void>();
    let held = 0;
    await page.route('**/*', async route => {
      const request = route.request();
      if (request.resourceType() === 'font' || (request.resourceType() === 'script' && request.url().startsWith(origin))) {
        held++;
        await pending.promise;
      }
      await route.continue();
    });
    const geometry = () => page.locator('#hero-title').evaluate(heading => {
      const { x, y, width, height } = heading.getBoundingClientRect();
      const phrase = heading.querySelector('.hero__accent')!;
      const text = document.createRange();
      text.selectNodeContents(phrase);
      // Separate text fragments on the same line still count as one line.
      const phraseLines = new Set([...text.getClientRects()].filter(rect => rect.width > 0).map(rect => rect.top)).size;
      const paragraphHeight = document.querySelector('.home-header .hero__tagline')!.getBoundingClientRect().height;
      return { x, y, width, height, paragraphHeight, phraseWidth: phrase.getBoundingClientRect().width, phraseLines };
    });
    const label = `${engine} ${width}px home heading`;
    try {
      await page.goto(`${origin}/`, { waitUntil: 'commit' });
      await page.locator('#hero-title').waitFor();
      await page.waitForFunction(() => document.fonts.status === 'loading');
      const cold = await geometry();
      assert(held > 0, `${label}: fonts and modules must still be held`);
      pending.resolve();
      await page.waitForLoadState('load');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(900);
      const settled = await geometry();
      for (const key of ['x', 'y', 'width', 'height', 'paragraphHeight'] as const) {
        assert(Math.abs(cold[key] - settled[key]) <= 1, `${label}: ${key} changed: ${JSON.stringify({ cold, settled })}`);
      }
      assert.equal(cold.phraseLines, settled.phraseLines, `${label}: the second phrase must keep its line count`);
      if (width === 375) assert.equal(cold.phraseLines, 2, `${label}: the second phrase wraps at narrow widths`);
      if (width === 1024) for (const [phase, box] of Object.entries({ cold, settled })) {
        assert.equal(box.phraseLines, 1, `${label} ${phase}: the second phrase must fit on one line`);
        assert(box.phraseWidth <= box.width * 0.98, `${label} ${phase}: leave at least 2% width for font/rendering differences: ${JSON.stringify(box)}`);
      }
      console.log(`${label}: ${JSON.stringify({ cold, settled })}`);
    } finally {
      pending.resolve();
      await context.close();
    }
  }
}
