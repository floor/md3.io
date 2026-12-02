import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

/** Every contents destination, including adjacent headings and bottom-clamped landings. */
export async function checkContentsNavigation(browser: Browser, base: string, output: string) {
  const results: unknown[] = [], failures: string[] = [];
  const edgeCases: Record<string, unknown> = {};
  const routes = ['/components/button/', '/components/button/develop/', '/components/button/accessibility/', '/develop/server-rendering/', '/develop/architecture/', '/develop/frameworks/react/'];
  const viewports = [{ width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 1280, height: 480 }];
  const context = await browser.newContext({ reducedMotion: 'no-preference' });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      for (const path of routes) {
        await page.goto(new URL(path, base).href);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1000);
        const toc = page.locator('.doc-toc');
        if (!await toc.count()) {
          // Accessibility may have only a title today; when its sections ship, check every one.
          assert.equal(path, '/components/button/accessibility/', `${path}: expected a contents list`);
          results.push({ viewport, path, entries: 0 }); continue;
        }
        const links = toc.locator('a:visible');
        const count = await links.count();
        for (let index = 0; index < count; index++) {
          const link = links.nth(index);
          const href = await link.getAttribute('href');
          await link.click();
          await page.waitForTimeout(1000);
          const state = await link.evaluate((a, first) => {
            const heading = first ? document.querySelector<HTMLElement>('#content h1') : document.getElementById(decodeURIComponent((a as HTMLAnchorElement).hash.slice(1)));
            const rect = heading?.getBoundingClientRect();
            const margin = heading ? parseFloat(getComputedStyle(heading).scrollMarginTop) || 0 : 0;
            const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
            const expectedScroll = first ? 0 : Math.min(max, Math.max(0, (rect?.top ?? 0) + scrollY - margin));
            const current = [...document.querySelectorAll('.doc-toc a[aria-current]')];
            const tabs = document.querySelector('.navigation-tabs')?.getBoundingClientRect();
            const title = document.querySelector('#content h1');
            return { current: current.length === 1 && current[0] === a, scroll: scrollY, expectedScroll, heading: heading?.textContent?.trim(), top: rect?.top, margin, tabsBottom: tabs?.bottom ?? 0,
              titleFocused: document.activeElement === title, titleOutline: title ? getComputedStyle(title).outlineStyle : '', articleAttributes: document.querySelectorAll('article.md[id],article.md[tabindex]').length };
          }, index === 0);
          const label = `${viewport.width}x${viewport.height} ${path} ${href}`;
          const errors: string[] = [];
          if (!state.current) errors.push('clicked entry is not the sole current entry');
          if (Math.abs(state.scroll - state.expectedScroll) > 2) errors.push(`scroll ${state.scroll}, expected ${state.expectedScroll}`);
          if (index === 0 && !state.titleFocused) errors.push('page title does not have focus');
          if (state.articleAttributes) errors.push('article has id or tabindex');
          if (index > 0 && state.top! < state.tabsBottom - 2) errors.push('heading covered by the sticky tabs');
          results.push({ viewport, path, href, index, state, errors });
          failures.push(...errors.map(error => `${label}: ${error}`));
        }
        // A selected entry clamped at the bottom remains current at rest, but a reader's wheel
        // releases it. The sections then follow their own landing margins, not a viewport fraction.
        await links.nth(count - 2).click();
        await page.waitForTimeout(1000);
        if (await links.nth(count - 2).getAttribute('aria-current') !== 'location') failures.push(`${viewport.width} ${path}: bottom-clamped selection does not stay current`);
        const beforeWheel = await page.evaluate(() => scrollY);
        await page.mouse.move(viewport.width / 2, viewport.height / 2);
        await page.mouse.wheel(0, -300);
        await page.waitForTimeout(1000);
        const reading = await page.evaluate(() => {
          const shown = [...document.querySelectorAll<HTMLAnchorElement>('.doc-toc a')].filter(a => a.getClientRects().length);
          let expected: HTMLAnchorElement | undefined = shown[0];
          for (const a of shown.slice(1)) {
            const heading = document.getElementById(decodeURIComponent(a.hash.slice(1)));
            if (heading && heading.getBoundingClientRect().top <= (parseFloat(getComputedStyle(heading).scrollMarginTop) || 0) + 2) expected = a;
          }
          if (scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2) expected = shown.at(-1);
          return { y: scrollY, expected: expected?.getAttribute('href'), current: shown.find(a => a.hasAttribute('aria-current'))?.getAttribute('href') };
        });
        if (reading.y >= beforeWheel) failures.push(`${path}: the reader did not scroll`);
        if (reading.current !== reading.expected) failures.push(`${path}: wheel did not release the clicked entry (${JSON.stringify(reading)})`);
        // Keyboard activation must also focus the h1 without drawing a new ring.
        await links.first().focus();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(1000);
        const top = await page.evaluate(() => { const h1 = document.querySelector('#content h1')!; return { y: scrollY, focused: document.activeElement === h1, outline: getComputedStyle(h1).outlineStyle }; });
        if (top.y !== 0 || !top.focused || top.outline !== 'none') failures.push(`${viewport.width} ${path}: keyboard top ${JSON.stringify(top)}`);
      }
    }
    // The bottom rule must not choose the final entry on a page that fits at scrollY zero.
    // Component bodies have a viewport-sized minimum plus their hero, so use a short document.
    await page.setViewportSize({ width: 1920, height: 8000 });
    await page.goto(new URL('/develop/architecture/', base).href);
    await page.waitForTimeout(1000);
    const short = await page.evaluate(() => ({ y: scrollY, height: document.documentElement.scrollHeight, viewport: innerHeight, first: document.querySelector('.doc-toc a')?.hasAttribute('aria-current') }));
    edgeCases.short = short;
    assert.equal(short.height, short.viewport, 'the short-page case really fits in the viewport');
    if (short.y !== 0 || !short.first) failures.push(`short page at zero: ${JSON.stringify(short)}`);
    // When the list hides, focus goes to the heading, never to the article.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(new URL('/components/button/', base).href);
    await page.waitForTimeout(1000);
    await page.locator('.doc-toc a').first().focus();
    await page.setViewportSize({ width: 1000, height: 900 });
    await page.waitForTimeout(1000);
    const hidden = await page.evaluate(() => { const h1 = document.querySelector('#content h1')!; return { focused: document.activeElement === h1, outline: getComputedStyle(h1).outlineStyle }; });
    edgeCases.hidden = hidden;
    if (!hidden.focused || hidden.outline !== 'none') failures.push(`hidden contents focus: ${JSON.stringify(hidden)}`);
  } finally { await context.close(); }
  // The page-top URL is a real history destination in both navigation implementations.
  const historyCases: unknown[] = [];
  for (const fallback of [false, true]) {
    const historyContext = await browser.newContext({ viewport: viewports[0] });
    try {
      if (fallback) await historyContext.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined }));
      const page = await historyContext.newPage();
      await page.goto(new URL('/develop/architecture/', base).href);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1000);
      const links = page.locator('.doc-toc a');
      const chosen = links.nth(await links.count() - 2);
      await chosen.click();
      // Capture the history position once the browser's smooth anchor scroll has landed.
      const anchor = (await chosen.getAttribute('href'))!.slice(1);
      await page.waitForFunction(id => {
        const heading = document.getElementById(id)!;
        const margin = parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
        const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
        const wanted = Math.min(max, Math.max(0, heading.getBoundingClientRect().top + scrollY - margin));
        return Math.abs(scrollY - wanted) <= 2;
      }, anchor);
      // The landings are smooth scrolls of about two seconds, so a fixed sleep reads
      // them mid-glide and the two readings differ by the animation's phase. Wait
      // instead until the glide has started and the position has held for ten frames, or, when the
      // glide is already over, until the position has held for two seconds' worth of frames.
      const scrollSettled = () => page.waitForFunction(() => new Promise<boolean>(resolve => {
        let last = scrollY, still = 0, moved = false;
        const frame = () => {
          const now = scrollY;
          if (now !== last) { moved = true; still = 0; } else still += 1;
          last = now;
          if (still >= (moved ? 10 : 120)) return resolve(true);
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }), undefined, { timeout: 15000 });
      await scrollSettled();
      const prior = await page.evaluate(() => ({ hash: location.hash, y: scrollY }));
      await links.first().evaluate(link => link.focus({ preventScroll: true }));
      await page.keyboard.press('Enter');
      await scrollSettled();
      await page.goBack();
      await scrollSettled();
      const back = await page.evaluate(() => ({ hash: location.hash, y: scrollY }));
      await page.goForward();
      await scrollSettled();
      const forward = await page.evaluate(() => ({ hash: location.hash, y: scrollY, titleFocused: document.activeElement === document.querySelector('#content h1') }));
      historyCases.push({ fallback, prior, back, forward });
      if (back.hash !== prior.hash || Math.abs(back.y - prior.y) > 2) failures.push(`history fallback=${fallback}: Back ${JSON.stringify({ prior, back })}`);
      if (forward.hash || forward.y !== 0 || !forward.titleFocused) failures.push(`history fallback=${fallback}: Forward ${JSON.stringify(forward)}`);
    } finally { await historyContext.close(); }
  }
  edgeCases.history = historyCases;
  await mkdir(output, { recursive: true });
  await writeFile(`${output}/contents-navigation.json`, JSON.stringify({ results, failures, edgeCases }, null, 2));
  console.log(`Contents navigation: ${results.length} entry cases, ${viewports.length} viewports, ${failures.length} failures.`);
  for (const error of failures.slice(0, 20)) console.error(error);
  assert.equal(failures.length, 0, 'every contents entry is current and lands at its own margin (page title at scrollY 0)');
}
