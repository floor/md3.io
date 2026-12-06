// The home install card: Latest is the selected release for a reader without a saved choice; a saved
// choice wins. Chromium and WebKit, fresh profiles.
import assert from 'node:assert/strict';
import { chromium, webkit, type Browser } from 'playwright';
import { handleRequest } from '../server';
import { offeredReleases } from '../src/server/releases';
import { checkHomeHeading } from './check-home-heading';

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const origin = `http://127.0.0.1:${server.port}`;
const browsers: Browser[] = [];
try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch(); browsers.push(browser);
    await checkHomeHeading(browser, origin, engine.name());
    for (const saved of [null, 'next', 'latest'] as const) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      if (saved) await context.addInitScript(value => localStorage.setItem('md3-release', value), saved);
      const page = await context.newPage();
      await page.goto(`${origin}/`);
      // A saved Preview falls back to Latest while npm's next is not ahead of latest (the owner, 2026-12-04).
      const expected = saved && offeredReleases().some(({ id }) => id === saved) ? saved : 'latest';
      const where = `${engine.name()}, saved ${saved ?? 'nothing'}`;
      // The parsed page, before any script upgrades it, and the settled page. A saved choice is checked settled only:
      // the server cannot know it, so its chip moves when the chips upgrade (the install command is right from the first paint).
      for (const when of saved ? ['settled'] : ['parsed', 'settled']) {
        if (when === 'settled') await page.waitForLoadState('networkidle');
        const state = await page.evaluate(() => {
          const chips = document.querySelector('m-chips.hero__release')!;
          const selected = [...chips.shadowRoot!.querySelectorAll('[part~="chip"]')].filter(chip => chip.getAttribute('aria-selected') === 'true').map(chip => chip.getAttribute('data-value'));
          const shown = [...document.querySelectorAll<HTMLElement>('.home-hero__install .doc-install__release')].filter(block => block.offsetParent).map(block => block.dataset.release);
          return { selected, shown };
        });
        assert.deepEqual(state.selected, [expected], `${where} (${when}): the selected release chip is ${state.selected.join(', ') || 'none'}`);
        assert.deepEqual(state.shown, [expected], `${where} (${when}): the install command shown is ${state.shown.join(', ') || 'none'}`);
      }
      const label = await page.locator('m-chips.hero__release').evaluate(chips => chips.shadowRoot!.querySelector('[data-value="latest"]')!.getAttribute('aria-label'));
      assert.match(label ?? '', /^Latest( \d+\.\d+\.\d+)?$/, `${where}: the Latest chip reads ${label}`);
      await context.close();
    }
  }
  console.log('Home release: Latest by default, a saved choice wins, in Chromium and WebKit.');
} finally {
  for (const browser of browsers) await browser.close();
  server.stop(true);
}
