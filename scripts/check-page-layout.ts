import { components } from '../src/shared/components';
import assert from 'node:assert/strict';
import { addonsPublic, blogPublic, stylesPublic } from '../src/shared/visibility';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Browser, Frame, Locator, Page } from 'playwright';
import { stylePages } from '../src/server/styles';
import { checkTargets as checkTargetAreas } from './check-input-targets';
import { openSettings } from './panel-driver';

const viewports = [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 700, height: 900 },
  { width: 1024, height: 900 },
  { width: 1440, height: 900 },
];

const fixedRoutes = [
  ['home', '/'],
  ['component-overview', '/components/'],
  // A component's Overview tab (its scenarios) and its Playground tab (the playground).
  ['component-detail', '/components/button/'],
  ['component-playground', '/components/button/playground/', '#preview'],
  ['get-started', '/get-started/'],
  ['why-material', '/why/'],
  ['installation', '/get-started/installation/'],
  ['upgrading', '/get-started/upgrading/'],
  ['documentation', '/core/'],
  ['guide', '/core/frameworks/'],
  ['api-reference', '/components/button/develop/'],
  ['privacy', '/privacy/'],
  ['credits', '/credits/'],
  ['not-found', '/layout-check-missing-page/'],
] as const;

type RouteCase = {
  name: string;
  path: string;
  frame?: string;
};

type Box = { x: number; y: number; width: number; height: number };
type Geometry = Awaited<ReturnType<typeof geometry>>;

async function geometry(page: Page) {
  return page.evaluate(() => {
    const box = (node: Element | null) => {
      if (!node?.getClientRects().length) return null;
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x: x + scrollX, y: y + scrollY, width, height };
    };
    return {
      // The phone's app bar, or from 600px (no app bar) the rail: the shell's own chrome.
      header: box(document.querySelector('.header')) ?? box(document.getElementById('site-primary-rail')),
      main: box(document.querySelector('main')),
      heading: box(document.querySelector('main h1')),
      frames: [...document.querySelectorAll('main iframe[title]')].map(frame => ({
        key: frame.id || frame.getAttribute('src') || frame.getAttribute('data-src'),
        title: frame.getAttribute('title'), box: box(frame), autosize: frame.hasAttribute('data-autosize'),
      })),
    };
  });
}

function stableBox(before: Box | null, after: Box | null, keys: (keyof Box)[], tolerance: number, label: string) {
  assert(before && after, `${label} must have geometry before and after upgrades`);
  const movement = keys.filter(key => Math.abs(before[key] - after[key]) > tolerance);
  assert.deepEqual(movement, [], `${label} moved: ${JSON.stringify({ before, after })}`);
}

// How much narrower a centred header's text must fit on the same lines, in pixels.
const LEAD_ROOM = 6;
/**
 * A centred title moves by half a line when the text under it takes another line, as the font arrives or on a machine
 * that draws it a little wider. So that text keeps its lines with LEAD_ROOM less than the width it may take: most near
 * misses fail here, on every machine, rather than on one of them. Only the text narrows: its size follows the tile's
 * width (site.css, cqi), and would shrink with it.
 */
async function tightLead(page: Page) {
  return page.evaluate(room => {
    const tile = document.querySelector<HTMLElement>('main .page-hero__text');
    const lead = tile?.querySelector('p');
    if (!tile || !lead) return null;
    const box = getComputedStyle(tile), text = getComputedStyle(lead);
    if (box.justifyContent !== 'center') return null;
    const inside = tile.clientWidth - parseFloat(box.paddingInlineStart) - parseFloat(box.paddingInlineEnd);
    const width = Math.min(inside, parseFloat(text.maxWidth) || inside);
    const before = lead.getBoundingClientRect().height, style = lead.getAttribute('style');
    try {
      lead.style.setProperty('max-width', `${width - room}px`, 'important');
      return lead.getBoundingClientRect().height > before + 1 ? lead.textContent?.trim() : null;
    } finally {
      if (style === null) lead.removeAttribute('style'); else lead.setAttribute('style', style);
    }
  }, LEAD_ROOM);
}

async function checkChrome(page: Page, destinations: string[], width: number, label: string) {
  // The media-query handler updates the inactive landmark on its next frame.
  await page.locator(width < 600 ? '#site-primary-bar' : '#site-primary-rail').waitFor();
  const dimensions = await page.evaluate(() => ({ viewport: innerWidth, root: document.documentElement.scrollWidth }));
  assert.equal(dimensions.viewport, width, `${label}: CSS viewport width`);
  assert(dimensions.root <= dimensions.viewport, `${label}: document is ${dimensions.root}px in a ${dimensions.viewport}px viewport`);
  const nav = page.getByRole('navigation', { name: 'Primary navigation', exact: true });
  assert.equal(await nav.count(), 1, `${label}: one primary navigation landmark`);
  // The rail (from 600px) leads with the home page; the phone's bar does not.
  assert.deepEqual(await nav.getByRole('link').evaluateAll(nodes => nodes.map(node => node.getAttribute('href'))), width < 600 ? destinations : ['/', ...destinations], label);
  return nav;
}

async function checkTargets(page: Page, label: string) {
  const selector = [
    'button', 'summary', 'select', 'textarea', 'input:not([type="hidden"])',
    '.header__logo', '.site-nav-link', '.mtrl-drawer__item', '.doc-toc a', '.site-footer__links a',
    '.component-card h3 a', 'a.styles-card', 'a.doc-card', '.hero__actions a.mtrl-button', '.hero__start a.mtrl-button', '.page-nav__link', '.not-found > a',
    '.page-heading__top a', '.doc-toolbar a', '.catalog-note a', '.lab-api-link', '.lab-upload', '#search-dialog [role=option]',
    '[part~="container"].mtrl-slider__container',
  ].join(', ');
  await checkTargetAreas(page.locator(selector), label, true);
}

async function checkFooter(page: Page, label: string) {
  const footer = page.locator('.site-footer');
  await footer.getByRole('link', { name: 'Credits', exact: true }).focus();
  await page.keyboard.press('Tab');
  const privacy = footer.getByRole('link', { name: 'Privacy', exact: true });
  assert(await privacy.evaluate(node => document.activeElement === node && node.matches(':focus-visible')), `${label}: the final site link receives visible keyboard focus`);
  assert(await privacy.evaluate(node => {
    const rect = node.getBoundingClientRect();
    const bar = document.getElementById('site-primary-bar')!;
    const bottom = bar.getClientRects().length ? bar.getBoundingClientRect().top : innerHeight;
    return rect.top >= 0 && rect.bottom <= bottom + 1 && node.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  }), `${label}: the focused footer link clears sticky UI`);
}

async function loadedFrame(target: Locator) {
  const handle = await target.elementHandle();
  const frame = await handle?.contentFrame();
  assert(frame, 'The visible iframe has a loaded document');
  assert(await target.getAttribute('title'), 'The iframe has an accessible title');
  return frame;
}

async function checkRouteFrame(page: Page, entry: RouteCase) {
  if (entry.frame) {
    const target = page.locator(entry.frame);
    await target.waitFor();
    const frame = await loadedFrame(target);
    const button = frame.getByRole('button', { name: 'Button', exact: true });
    await button.click();
    await page.getByRole('status').filter({ hasText: `${components.button.name} clicked` }).waitFor();
    await page.evaluate(() => scrollTo(0, 0));
  }
}

async function checkOverlays(page: Page, captures: string, width: number) {
  const capture = (name: string) => page.screenshot({ path: `${captures}/${name}-${width}.png`, animations: 'disabled' });
  const search = page.locator('#search-trigger');
  await search.tap();
  const dialog = page.getByRole('dialog', { name: 'Search the site' });
  const input = dialog.getByRole('combobox');
  await input.fill('dialog');
  await dialog.getByRole('option').first().waitFor();
  await checkTargets(page, `${width}px search open`);
  const height = page.viewportSize()!.height;
  await page.setViewportSize({ width, height: 280 });
  await page.waitForFunction(() => {
    const root = document.getElementById('search-place')!.shadowRoot!;
    const panel = root.querySelector('.mtrl-search__surface')!.getBoundingClientRect();
    const viewport = window.visualViewport;
    const results = root.querySelector('.mtrl-search__suggestions')!;
    return panel.bottom <= (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight) + 1 &&
      results.scrollHeight > results.clientHeight && results.clientHeight >= 48;
  });
  await input.press('ArrowDown');
  await capture('focused-search-short');
  await page.setViewportSize({ width, height });
  // With a query present, the first Escape clears it and the second closes the search.
  await input.press('Escape');
  assert.equal(await input.inputValue(), '', `${width}px Escape clears the search query`);
  await input.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  // material's search button: focus returns to its inner button.
  await page.locator('#search-trigger button.mtrl-button:focus-visible').waitFor();
  if (width >= 600 && width < 840) {
    const open = page.locator('#site-nav-open');
    await open.press('Enter');
    const rail = page.getByRole('dialog', { name: 'Navigation', exact: true });
    await rail.waitFor();
    assert.match(await rail.ariaSnapshot(), /button "Close navigation"[\s\S]*navigation "Primary navigation"[\s\S]*link "Core"/);
    await checkTargets(page, `${width}px rail open`);
    await capture('open-rail');
    await page.keyboard.press('Escape');
    await rail.waitFor({ state: 'hidden' });
    await page.locator('#site-nav-open:focus-visible').waitFor();
  }
}

export async function checkPageLayout(browser: Browser, base: string, output: string) {
  const captures = resolve(output, 'page-layout');
  await mkdir(captures, { recursive: true });
  const url = (path: string) => new URL(path, base).href;
  const routes: RouteCase[] = [
    ...fixedRoutes.map(([name, path, frame]) => ({ name, path, frame })),
    ...stylePages.map(({ href }) => ({ name: href.replace(/^\/|\/$/g, '').replaceAll('/', '-'), path: href })),
  ];
  // Hidden sections (src/shared/visibility.ts) have no navigation entry.
  const destinations = ['/get-started/', '/core/', '/styles/', '/components/', ...(addonsPublic ? ['/addons/'] : []), ...(blogPublic ? ['/blog/'] : [])];
  const measurements: { viewport: typeof viewports[number]; path: string; cold: Geometry; settled: Geometry; delayed: { fonts: number; scripts: number } }[] = [];
  // Every header near another line, reported together at the end.
  const tight: string[] = [];
  const context = await browser.newContext({ hasTouch: true, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  try {
    for (const [index, viewport] of viewports.entries()) {
      console.log(`Checking ${routes.length} page routes at ${viewport.width} × ${viewport.height}px`);
      for (const entry of routes) {
        const label = `${viewport.width}px ${entry.path}`;
        const page = await context.newPage();
        await page.setViewportSize(viewport);
        page.setDefaultTimeout(12000);
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        const pending = Promise.withResolvers<void>();
        const delayed = { fonts: 0, scripts: 0 };
        await page.route('**/*', async route => {
          const request = route.request();
          const type = request.resourceType();
          if (type === 'font' || (type === 'script' && request.url().startsWith(base))) {
            delayed[type === 'font' ? 'fonts' : 'scripts']++;
            await pending.promise;
          }
          await route.continue();
        });
        try {
          const response = await page.goto(url(entry.path), { waitUntil: 'commit' });
          assert.equal(response?.status(), entry.name === 'not-found' ? 404 : 200, label);
          // The page's own: material's app bar in an example has an <h1> of its own, `part="headline"`.
          const heading = page.getByRole('heading', { level: 1 }).and(page.locator('h1:not([part])'));
          await heading.waitFor();
          assert(await heading.textContent(), `${label}: main heading has a name`);
          assert.equal(await page.getByRole('main').getByRole('heading', { level: 1 }).and(page.locator('h1:not([part])')).count(), 1, label);
          if (entry.frame) await page.locator(entry.frame).waitFor();
          await page.waitForFunction(() => document.fonts.status === 'loading');
          const cold = await geometry(page);
          assert(delayed.fonts > 0 && delayed.scripts > 0, `${label}: must sample with fonts and modules still held`);
          pending.resolve();

          await page.waitForLoadState('load');
          await page.evaluate(() => document.fonts.ready);
          if (entry.frame) {
            const frame = await loadedFrame(page.locator(entry.frame));
            await frame.waitForLoadState('load');
            await frame.evaluate(() => document.fonts.ready);
          }
          const settled = await geometry(page);
          stableBox(cold.header, settled.header, ['x', 'y', 'width', 'height'], 1, `${label} header`);
          stableBox(cold.main, settled.main, ['x', 'y', 'width'], 1, `${label} main`);
          // The centered Privacy and Credits articles can change width when their font loads.
          const headingPosition = (heading: Box | null) => (entry.name === 'privacy' || entry.name === 'credits') && heading
            ? { ...heading, x: heading.x + heading.width / 2 }
            : heading;
          const lead = await tightLead(page);
          if (lead) tight.push(`${label}: ${lead}`);
          stableBox(headingPosition(cold.heading), headingPosition(settled.heading), ['x', 'y'], 8, `${label} heading`);
          assert.deepEqual(cold.frames.map(frame => frame.key), settled.frames.map(frame => frame.key), `${label}: frame identity`);
          for (const [index, frame] of cold.frames.entries()) {
            const final = settled.frames[index]!;
            if (frame.box || final.box) {
              // The Shape gallery below the fold negotiates its own height.
              const expected = frame.box;
              const keys: (keyof Box)[] = frame.autosize ? ['x', 'width'] : ['x', 'y', 'width', 'height'];
              stableBox(expected, final.box, keys, 8, `${label} ${frame.title}`);
            }
          }
          measurements.push({ viewport, path: entry.path, cold, settled, delayed });

          const nav = await checkChrome(page, destinations, viewport.width, label);
          await checkTargets(page, label);
          await page.screenshot({ path: `${captures}/${entry.name}-${viewport.width}-initial.png`, animations: 'disabled' });
          // Before the full-page capture, after which Chromium no longer reports touch (dense mouse targets would show).
          if (entry.name === 'home') await checkOverlays(page, captures, viewport.width);
          await page.screenshot({ path: `${captures}/${entry.name}-${viewport.width}-full.png`, animations: 'disabled', fullPage: true });
          await checkRouteFrame(page, entry);
          if (entry.name === 'component-playground') {
            await openSettings(page);
            const field = page.getByRole('textbox', { name: 'Text', exact: true });
            await field.fill('Phone and resize');
            await page.frameLocator('#preview').getByRole('button', { name: 'Phone and resize', exact: true }).waitFor();
            await page.screenshot({ path: `${captures}/configured-playground-${viewport.width}.png`, animations: 'disabled' });
          }
          // The site's one footer is at the end of the home page.
          if (entry.name === 'home') await checkFooter(page, label);
          const resized = viewports[(index + 1) % viewports.length]!;
          await page.setViewportSize(resized);
          await checkChrome(page, destinations, resized.width, `${label} resized to ${resized.width}px`);
          if (entry.name === 'component-playground') {
            assert.equal(await page.getByRole('textbox', { name: 'Text', exact: true }).inputValue(), 'Phone and resize', label);
          }
          const destination = nav.getByRole('link', { name: 'Core', exact: true });
          await destination.click();
          await page.waitForURL(url('/core/'));
          assert.deepEqual(errors, [], label);
        } finally {
          pending.resolve();
          await page.close();
        }
      }
    }
    await writeFile(`${captures}/geometry.json`, JSON.stringify(measurements, null, 2) + '\n');
    assert.deepEqual(tight, [], `These headers' texts are within ${LEAD_ROOM}px of another line; shorten them`);
  } finally {
    await context.close();
  }
  console.log(`Page layout checks passed: ${measurements.length} cold loads and resizes across ${viewports.length} widths.`);
}
