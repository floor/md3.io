// The stable home always selects Latest, including profiles with an old saved Preview choice.
// Chromium and WebKit, fresh profiles.
import assert from 'node:assert/strict';
import { chromium, webkit, type Browser } from 'playwright';
import { handleRequest } from '../server';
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
      // A site selects its own release, even if an old saved choice names the other one.
      const expected = 'latest';
      const where = `${engine.name()}, saved ${saved ?? 'nothing'}`;
      // Each site's SSR choice stays selected after page load and once upgrades settle,
      // including a profile with a saved choice for the other site.
      for (const when of ['parsed', 'settled']) {
        if (when === 'settled') await page.waitForLoadState('networkidle');
        const state = await page.evaluate(() => {
          const selected = document.querySelector('.hero__release [data-current]')?.getAttribute('data-release');
          const shown = [...document.querySelectorAll<HTMLElement>('.home-hero__install .doc-install__release')].filter(block => block.offsetParent).map(block => block.dataset.release);
          return { selected: selected ? [selected] : [], shown };
        });
        assert.deepEqual(state.selected, [expected], `${where} (${when}): the selected release is ${state.selected.join(', ') || 'none'}`);
        assert.deepEqual(state.shown, [expected], `${where} (${when}): the install command shown is ${state.shown.join(', ') || 'none'}`);
      }
      const label = (await page.locator('.hero__release [data-release="latest"]').innerText()).trim();
      assert.match(label, /^(\d+\.\d+\.\d+|Stable)$/, `${where}: the Stable button reads ${label}`);
      assert.equal(await page.locator('.hero__release').getByRole('button', { name: /^Stable( \d+\.\d+\.\d+)?$/ }).count(), 1, `${where}: the Stable button's accessible name keeps the word`);
      await context.close();
    }
  }
  console.log('Home release: the stable site stays on Stable for every saved choice, in Chromium and WebKit.');
} finally {
  for (const browser of browsers) await browser.close();
  server.stop(true);
}
