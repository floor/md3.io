import assert from 'node:assert/strict';
import { chromium, type Locator, type Page } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { handleRequest } from '../server';
import { getStartedSections } from '../src/server/get-started';
import { contrastRatio } from '../src/shared/color';

const output = 'analysis/get-started/captures';
await mkdir(output, { recursive: true });
const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const browser = await chromium.launch();
const captures = process.argv.includes('--captures');
// Viewport slices preserve the actual rail and sticky picture geometry. A tall locator screenshot
// temporarily enlarges the viewport, which changes this responsive layout while taking the shot.
async function captureRegion(page: Page, region: Locator, name: string) {
  const bounds = await region.evaluate(node => ({ top: node.getBoundingClientRect().top + scrollY, height: node.getBoundingClientRect().height }));
  const step = page.viewportSize()!.height - 160;
  for (let offset = 0, index = 0; offset < bounds.height; offset += step, index++) {
    await page.evaluate(top => scrollTo(0, Math.max(0, top - 72)), bounds.top + offset);
    await page.mouse.move(page.viewportSize()!.width - 2, 0);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${output}/${name}${index ? `-${index + 1}` : ''}.png` });
  }
}
let checked = 0;
try {
  for (const width of [1440, 900, 390]) for (const theme of ['baseline', 'monochrome']) for (const mode of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'no-preference', colorScheme: mode as 'light' | 'dark' });
    await context.addInitScript(({ theme, mode }) => {
      localStorage.setItem('md3-preview-appearance', JSON.stringify({ theme, mode }));
      localStorage.setItem('md3-site-mode', mode);
    }, { theme, mode });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const ready = Promise.withResolvers<void>();
    await page.route('**/*.js', async route => { await ready.promise; await route.continue(); });
    try {
      await page.goto(`${server.url}get-started/`, { waitUntil: 'commit' });
      await page.locator('.start-page h1').waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('.start-page svg.page-hero__waves').count(), 6, 'all art exists before scripts');
      assert.equal(await page.locator('#section-index').count(), 0);
      const boxes = () => page.locator('.start-page h1, .start-section, .start-section__picture, .start-card').evaluateAll(nodes => nodes.map(node => {
        const box = node.getBoundingClientRect();return { x: box.x + scrollX, y: box.y + scrollY, width: box.width, height: box.height };
      }));
      const early = await boxes();
      if (captures) await page.screenshot({ path: `${output}/${width}-${theme}-${mode}-early.png` });
      ready.resolve();
      await page.unrouteAll({ behavior: 'wait' });
      await page.waitForLoadState('networkidle');
      const settled = await boxes();
      assert.equal(settled.length, early.length);
      for (let index = 0; index < early.length; index++) for (const dimension of ['x', 'y', 'width', 'height'] as const) assert(Math.abs(early[index]![dimension] - settled[index]![dimension]) < 1, `${width} ${theme} ${mode}: ${index} ${dimension} moved`);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.siteTheme), theme);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.themeMode), mode);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page fits viewport');
      for (const link of await page.locator('.page-nav__link').all()) assert(await link.evaluate(node => node.querySelector('.page-nav__title')!.getBoundingClientRect().top >= node.querySelector('.page-nav__label')!.getBoundingClientRect().bottom - 1), 'pager title sits below its label');
      if (captures) await captureRegion(page, page.locator('.start-header'), `${width}-${theme}-${mode}-header`);
      for (const section of getStartedSections) {
        const region = page.locator(`section[aria-labelledby="${section.id}"]`);
        assert(await region.locator('.start-intro').evaluate(node => node.getBoundingClientRect().height <= parseFloat(getComputedStyle(node).lineHeight) * 2 + 1), `${width}: ${section.id} introduction fits two lines`);
        const picture = region.locator('.start-section__picture');
        const text = region.locator('.start-section__content');
        const p = (await picture.boundingBox())!, t = (await text.boundingBox())!;
        assert(width >= 900 ? p.x > t.x : p.y < t.y, `${width}: picture beside or above ${section.id}`);
        assert.equal(await picture.evaluate(node => getComputedStyle(node).position), width >= 900 ? 'sticky' : 'relative');
        assert.equal(await region.locator('.start-card a[href]').count(), section.cards.length);
        assert.equal(await region.locator('.start-card').evaluateAll(cards => cards.every(card => card.querySelectorAll('a[href],button,[tabindex="0"]').length === 1)), true, 'one native control per card');
        for (const card of await region.locator('.start-card').all()) {
          await card.evaluate(node => {
            const marker = document.createElement('button'); marker.id = 'before-start-card'; marker.textContent = 'Before card'; marker.style.position = 'fixed';
            node.before(marker); marker.focus();
          });
          await page.keyboard.press('Tab');
          assert(await card.locator('a').evaluate(link => document.activeElement === link), 'Tab enters each card at its link');
          await page.keyboard.press('Tab');
          assert(await card.evaluate(node => !node.contains(document.activeElement)), 'the next Tab leaves the card');
          await page.locator('#before-start-card').evaluate(node => node.remove());
        }
        await page.locator('#content').focus();
        await region.scrollIntoViewIfNeeded();
        assert(await text.evaluate(node => node.getBoundingClientRect().left >= 0), 'section text stays inside the viewport');
        if (captures) await captureRegion(page, region, `${width}-${theme}-${mode}-${section.id}`);
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      assert.equal(await page.locator('.start-section__picture').first().evaluate(node => getComputedStyle(node).position), 'relative', 'reduced motion removes sticky picture changes');
      await page.locator('m-button-group.doc-install__switch:visible').first().getByRole('button', { name: 'pnpm', exact: true }).click();
      assert.equal(await page.locator('m-button-group.doc-install__switch:visible').first().getAttribute('data-package-manager'), 'pnpm', 'the pnpm group shows');
      await page.reload();
      assert.equal(await page.evaluate(() => document.documentElement.dataset.packageManager), 'pnpm', 'manager survives a visit');
      assert.equal(errors.length, 0, errors.join('\n'));
      checked++;
    } finally { ready.resolve(); await context.close(); }
  }
  for (const theme of ['baseline', 'content', 'monochrome']) for (const mode of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addInitScript(({ theme, mode }) => { localStorage.setItem('md3-preview-appearance', JSON.stringify({ theme, mode })); localStorage.setItem('md3-site-mode', mode); }, { theme, mode });
    const page = await context.newPage();
    try {
      await page.goto(`${server.url}get-started/`);
      await page.evaluate(() => document.fonts.ready);
      const card = page.locator('.start-card').first();
      let hovered: unknown;
      for (const state of ['rest', 'hover', 'focus']) {
        await page.locator('#content').focus();
        await page.mouse.move(1438, 0);
        if (state === 'hover') await card.hover();
        if (state === 'focus') { await page.locator('#content').focus(); await page.keyboard.press('Tab'); assert(await card.locator('a').evaluate(link => document.activeElement === link), 'keyboard focuses the card link'); }
        await page.waitForTimeout(1000);
        const colors = await card.evaluate(host => {
          const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!;
          const hex = (color: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); return '#' + [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map(n => n.toString(16).padStart(2, '0')).join(''); };
          const root = host.shadowRoot!.querySelector('[part~="card"]')!;
          return { background: hex(getComputedStyle(root).backgroundColor), title: hex(getComputedStyle(host.querySelector('h3 a')!).color), text: hex(getComputedStyle(host.querySelector('p')!).color), shape: hex(getComputedStyle(host.querySelector('.start-card__shape path')!).fill), icon: hex(getComputedStyle(host.querySelector('.start-card__icon')!).color), transition: getComputedStyle(root).transitionDuration };
        });
        if (state === 'hover') hovered = colors;
        if (state === 'focus') assert.deepEqual(colors, hovered, 'keyboard focus matches hover');
        const ratios = { title: contrastRatio(colors.title, colors.background)!, text: contrastRatio(colors.text, colors.background)!, icon: contrastRatio(colors.icon, colors.shape)! };
        assert(ratios.title >= 4.5 && ratios.text >= 4.5 && ratios.icon >= 3, `${theme} ${mode} ${state}: contrast ${JSON.stringify(ratios)}`);
        assert(colors.transition.split(',').every(t => parseFloat(t) === .25), 'card transition is 250ms');
        console.log('Card contrast ' + JSON.stringify({ theme, mode, state, ...colors, ratios }));
        if (captures) await card.screenshot({ path: `${output}/card-${theme}-${mode}-${state}.png` });
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      assert.equal(await card.evaluate(host => getComputedStyle(host.shadowRoot!.querySelector('[part~="card"]')!).transitionDuration), '0s', 'no card transition under reduced motion');
    } finally { await context.close(); }
  }
  const plain = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const page = await plain.newPage();
  await page.goto(`${server.url}get-started/`);
  assert.equal(await page.locator('.start-section').count(), 5);
  assert.equal(await page.locator('.page-hero__waves').count(), 6);
  for (const section of getStartedSections) assert(await page.locator(`#${section.id}`).isVisible());
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await plain.close();
  console.log(`Get started checks passed: ${checked} width/theme/mode combinations, stable early frames, cards, install memory and no-script content.`);
} finally { await browser.close(); server.stop(true); }
