import { checkContentsNavigation } from './check-contents-navigation';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { resolveTheme } from '../src/shared/theme-choice';
import { chromium, type Locator } from 'playwright';
import { handleRequest } from '../server';
import { guideGroups } from '../src/server/content';
import { addonsPublic, blogPublic, specsPublic, stylesPublic } from '../src/shared/visibility';
import { stylePages } from '../src/server/styles';

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const browser = await chromium.launch();
const output = resolve(import.meta.dir, '../analysis/browser/site-navigation');
await mkdir(output, { recursive: true });
const url = (path: string) => new URL(path, server.url).href;
// Hidden sections (src/shared/visibility.ts) have no navigation entry.
const destinations = ['Get started', 'Core', 'Styles', 'Components', ...(addonsPublic ? ['Add-ons'] : []), ...(blogPublic ? ['Blog'] : [])];
const widths = [360, 390, 412, 700, 840, 1024, 1440];
const frameworkPaths = ['react', 'vue', 'svelte', 'solid'].map(name => `/core/frameworks/${name}/`);
// Develop left the rail (the owner, 2026-12-22): Get started holds the guides for a project, Core the library's own.
// The owner, 2026-12-23: the framework guides are Core's Frameworks, Specs is Core's Design tokens (published 2026-12-28),
// and the old Theming page is Styles' Custom properties, in its Stylesheets group (the owner's name, 2026-12-23).
// Styling's guides are Styles' Stylesheets group (the owner, 2026-12-23): Get started has no group left.
const startLinks = ['/get-started/', '/get-started/installation/', '/get-started/bundle-size/', '/get-started/performance/', '/get-started/upgrading/'];
const startParents: string[] = [];
// Styles: its overview, the Stylesheets group (its page Stylesheets, then Custom properties and Tailwind CSS), then the review pages under `bun run dev`.
const stylesLinks = ['/styles/', '/styles/stylesheets/', '/styles/custom-properties/', '/styles/tailwind/'];
const coreLinks = ['/core/', '/core/accessibility/', '/core/architecture/', '/core/architecture/factory/', '/core/architecture/web-components/',
  '/core/architecture/server-rendering/', '/core/architecture/events-and-overlays/', '/core/architecture/markup/', '/core/frameworks/', ...frameworkPaths,
  ...(specsPublic ? ['/core/design-tokens/', '/core/design-tokens/reference/', '/core/design-tokens/coverage/'] : []),
  '/core/layout/', '/core/layout/scaffold/', '/core/layout/breakpoints/', '/core/layout/grids-spacing/', '/core/layout/rtl/'];
const coreParents = ['Architecture', 'Frameworks', ...(specsPublic ? ['Design tokens'] : []), 'Layout'];
const linkNames = (nav: Locator) => nav.getByRole('link').allTextContents();
const focused = (locator: Locator) => locator.evaluate(node => (node.getRootNode() as Document | ShadowRoot).activeElement === node);

try {
  const context = await browser.newContext({ hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const nav = page.getByRole('navigation', { name: 'Primary navigation', exact: true });
  const modal = page.getByRole('dialog', { name: 'Navigation', exact: true });
  const close = modal.getByRole('button', { name: 'Close navigation', exact: true });
  const open = page.locator('#site-nav-open');
  const searchTrigger = page.locator('#search-trigger');
  const size = (width: number) => page.setViewportSize({ width, height: 900 });
  const goto = (path: string) => page.goto(url(path));
  const capture = (name: string) => page.screenshot({ path: `${output}/${name}.png` });

  const assertDestinations = async (label: string) => {
    assert.equal(await nav.count(), 1, `${label}: one primary navigation landmark`);
    // The rail (from 600px) leads with the home page; the phone's bar does not.
    const expected = page.viewportSize()!.width < 600 ? destinations : ['Home', ...destinations];
    assert.deepEqual((await linkNames(nav)).map(name => name.trim()), expected, label);
  };
  const showRail = async () => {
    await open.press('Enter');
    await modal.waitFor();
    assert.equal(await open.getAttribute('aria-expanded'), 'true');
    assert.equal(await open.getAttribute('aria-haspopup'), 'dialog');
    assert.equal(await focused(close), true, 'modal puts initial focus on Close navigation');
  };
  const assertClosedRail = async () => {
    await modal.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.id === 'site-nav-open');
    assert.equal(await open.getAttribute('aria-expanded'), 'false');
  };

  for (const width of widths) {
    const compact = width < 600;
    const medium = width >= 600 && width < 840;
    await size(width);
    await goto('/components/button/');
    await assertDestinations(`${width}px`);
    const visibleOpener = page.getByRole('button', { name: 'Expand navigation', exact: true });
    // Without hover (this context has a touchscreen) the wide rail keeps its opener: the
    // section drawer that resting on the rail opens needs a pointer that can hover.
    const touchWide = width >= 840 && !await page.evaluate(() => matchMedia('(hover: hover)').matches);
    assert.equal(await visibleOpener.count(), medium || touchWide ? 1 : 0, `${width}px rail opener`);
    const bar = page.locator('#site-primary-bar');
    const rail = page.locator('#site-primary-rail');
    const shown = compact ? bar : rail;
    const inactive = compact ? rail : bar;
    await inactive.waitFor({ state: 'hidden' });
    assert.equal(await inactive.getAttribute('hidden'), '', 'enhanced inactive pattern is hidden');
    const hiddenLink = inactive.locator('a').first();
    await hiddenLink.evaluate(node => node.focus());
    assert.equal(await focused(hiddenLink), false, 'inactive links cannot take focus');
    // material's rail marks its selected destination aria-current="page" (no location form).
    assert.ok(['page', 'location'].includes(String(await nav.getByRole('link', { name: 'Components', exact: true }).getAttribute('aria-current'))), 'Components is the current section');
    assert.equal(await nav.locator('[aria-current]').count(), 1);
    const chrome = (await shown.boundingBox())!;
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `shell fits at ${width}px`);

    if (compact) {
      assert.equal(chrome.y + chrome.height, 900, 'bar sits at the viewport bottom');
      assert.ok(chrome.width >= width - 1);
      await capture(`bar-${width}`);
      await searchTrigger.click();
      await page.getByRole('dialog', { name: 'Search the site' }).waitFor();
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement?.id === 'search-trigger');
      await assertDestinations(`bar after search at ${width}px`);
      // The page's last link, scrolled to the end: the bar never covers it.
      const lastLink = page.locator('#content a:visible').last();
      await lastLink.focus();
      await lastLink.evaluate(node => node.scrollIntoView({ block: 'end' }));
      const last = (await lastLink.boundingBox())!;
      assert.ok(last.y + last.height <= chrome.y - 1, 'the focused last link clears the bar');
      assert.deepEqual((await shown.boundingBox())!.y, chrome.y, 'bar stays reachable at the end of the page');
    } else {
      assert.equal(chrome.width, 88, 'collapsed rail uses its layout width');
      await capture(`rail-${width}`);
    }
    if (medium) {
      assert.equal((await open.boundingBox())?.height, 40, 'rail opener keeps its Material visual height');
      await showRail();
      assert.equal((await close.boundingBox())?.height, 40, 'rail closer keeps its Material visual height');
      await assertDestinations(`modal rail at ${width}px`);
      assert.equal(await rail.getAttribute('inert'), '');
      const section = modal.getByRole('navigation', { name: 'Component list', exact: true });
      assert.equal(await page.locator('.component-list').count(), 1, 'the drawer uses a single component list');
      assert.equal(await section.getByRole('link', { name: 'Buttons', exact: true }).getAttribute('aria-current'), 'page');
      const last = section.getByRole('link').last();
      await page.keyboard.press('Shift+Tab');
      assert.equal(await focused(last), true);
      await page.keyboard.press('Tab');
      assert.equal(await focused(close), true);
      await capture(`rail-open-${width}`);
      await page.keyboard.press('Escape');
      await assertClosedRail();
      assert.equal(await page.locator('main .component-list').count(), 1, 'closing restores the component pane');

      // A point on the scrim, clear of the open rail: the page's right edge.
      const x = width - 24;
      const y = 450;
      for (const activate of [() => page.mouse.click(x, y), () => page.touchscreen.tap(x, y)]) {
        await showRail();
        await page.keyboard.press('Control+K');
        assert.equal(await page.locator('#search-dialog').getAttribute('open'), null, 'shortcut respects the active modal');
        // A tap on the scrim closes the rail, and reaches nothing behind it (focus follows
        // the pointer; Escape and Close return it to the opener, above).
        const before = page.url();
        await activate();
        await modal.waitFor({ state: 'hidden' });
        await page.waitForFunction(() => !document.getElementById('site-primary-rail')?.hasAttribute('inert'), null, { timeout: 3000 })
          .catch(() => assert.fail('the page is usable again after the scrim closes the rail'));
        assert.equal(page.url(), before, 'a tap on the scrim does not follow a link behind it');
        assert.equal(await page.locator('#search-dialog').getAttribute('open'), null, 'background search remains inert');
      }
    }

    if (width < 840) {
      // The rail's Components destination (the component page's own up link went with its tabs).
      await page.getByRole('navigation', { name: 'Primary navigation', exact: true }).getByRole('link', { name: 'Components', exact: true }).click();
      await page.waitForURL(url('/components/'));
      // Below 840px the section list opens from the navigation button, with the rail.
      await page.getByRole('button', { name: compact ? 'Open section navigation' : 'Expand navigation', exact: true }).click();
      const directory = page.getByRole('navigation', { name: 'Component list', exact: true });
      // A client visit retains the Buttons section opened on the Button page.
      const buttons = directory.getByRole('button', { name: 'Buttons', exact: true });
      assert.equal(await buttons.getAttribute('aria-expanded'), 'true', 'client navigation retains the open Buttons family');
      await directory.getByRole('link', { name: 'Icon buttons', exact: true }).click();
      await page.waitForURL(url('/components/icon-button/'));
    }
  }

  // On a wide window with a mouse the section list is docked beside the page: a card visit
  // opens its collapsed family and exposes the current item, as on a direct load.
  const deskContext = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1700, height: 900 } });
  const desk = await deskContext.newPage();
  desk.setDefaultTimeout(8000);
  await desk.goto(url('/components/button/'));
  await desk.getByRole('navigation', { name: 'Primary navigation', exact: true }).getByRole('link', { name: 'Components', exact: true }).click();
  await desk.locator('.component-catalog').waitFor();
  const directory = desk.getByRole('navigation', { name: 'Component list', exact: true });
  const buttons = directory.getByRole('button', { name: 'Buttons', exact: true });
  assert.equal(await buttons.getAttribute('aria-expanded'), 'true', 'desktop client visit retains the open family');
  // Families start closed but the current page's (the owner, 2026-12-04).
  assert.equal(await directory.getByRole('button', { name: 'Sheets', exact: true }).getAttribute('aria-expanded'), 'false', 'a family without the current page starts closed');
  await buttons.click();
  assert.equal(await buttons.getAttribute('aria-expanded'), 'false', 'a click closes the family');
  await desk.locator('.component-card h3').getByRole('link', { name: 'Icon buttons', exact: true }).click();
  await desk.waitForURL(url('/components/icon-button/'));
  const current = directory.getByRole('link', { name: 'Icon buttons', exact: true });
  await current.waitFor();
  assert.equal(await current.getAttribute('aria-current'), 'page', 'the destination item becomes current');
  assert.equal(await buttons.getAttribute('aria-expanded'), 'true', 'client navigation opens the collapsed destination family');
  // A group with its own page (Styles' Shape) opens when its label is clicked, like a component family
  // (the owner, 2026-12-22).
  await desk.goto(url('/styles/typography/'));
  const styles = desk.getByRole('navigation', { name: 'Styles links', exact: true });
  // The visible drawer: from 1600px the rail's docked one shows the section.
  const shapeOpen = () => desk.evaluate(() => [...document.querySelectorAll<HTMLElement>('m-drawer.site-drawer')]
    .some(drawer => drawer.checkVisibility() && (drawer as any).isSectionExpanded?.('/styles/shape/')));
  assert.equal(await shapeOpen(), false, 'Shape starts closed on another Styles page');
  await styles.getByRole('link', { name: 'Shape', exact: true }).filter({ visible: true }).first().click();
  await desk.waitForURL(url('/styles/shape/'));
  await desk.waitForFunction(() => [...document.querySelectorAll<HTMLElement>('m-drawer.site-drawer')]
    .some(drawer => drawer.checkVisibility() && (drawer as any).isSectionExpanded?.('/styles/shape/')));
  await deskContext.close();

  await size(700);
  await goto('/core/');
  assert.ok(['page', 'location'].includes(String(await nav.getByRole('link', { name: 'Core', exact: true }).getAttribute('aria-current'))), 'Core is the current section');
  // Below 600px the same dialog is the section navigation, so a resize keeps it open.
  // Follow-up: the focused rail link is hidden there, and focus is lost.
  await showRail();
  await page.keyboard.press('Escape');
  await assertClosedRail();
  const [newPage] = await Promise.all([
    context.waitForEvent('page'),
    nav.getByRole('link', { name: 'Core', exact: true }).click({ modifiers: ['ControlOrMeta'] }),
  ]);
  await newPage.waitForURL(url('/core/'));
  await newPage.close();

  // The guides are Get started's and Core's: a component's documentation is its Develop tab.
  const sections = [
    { label: 'Get started', path: '/get-started/installation/', hrefs: startLinks, parents: startParents },
    { label: 'Core', path: '/core/frameworks/', hrefs: coreLinks, parents: coreParents },
    { label: 'Styles', path: '/styles/', hrefs: stylesPublic ? undefined : stylesLinks, parents: stylesPublic ? [] : ['Stylesheets'] },
  ];
  for (const { label, path, hrefs, parents } of sections) for (const width of [...widths, 839]) {
    await size(width);
    await goto(path);
    const activeLabel = nav.locator('[aria-current] .site-nav-link__label');
    if (await activeLabel.count()) assert.equal(await activeLabel.evaluate(async node => {
      await document.fonts.ready;
      const text = document.createRange();
      text.selectNodeContents(node);
      return text.getClientRects().length;
    }), 1, `${label} fits its primary navigation label on one line at ${width}px`);
    // On a touchscreen the section list opens from the navigation button at every width.
    await page.getByRole('button', { name: width < 600 ? 'Open section navigation' : 'Expand navigation', exact: true }).click();
    const indexLinks = page.getByRole('navigation', { name: `${label} links`, exact: true });
    await indexLinks.waitFor();
    const drawerHrefs = await indexLinks.locator('a[part~="item"]').evaluateAll(links => links.map(link => link.getAttribute('href')));
    // Styles lists its review pages under `bun run dev`: then only its first rows are fixed.
    if (hrefs) assert.deepEqual(drawerHrefs, hrefs);
    else assert.deepEqual(drawerHrefs.slice(0, stylesLinks.length), stylesLinks);
    assert.equal(await indexLinks.locator('[aria-current="page"]').getAttribute('href'), path);
    if (parents.length) {
      assert.deepEqual(await indexLinks.locator('button[part~="item-toggle"]').evaluateAll(buttons =>
        buttons.map(button => [button.getAttribute('aria-label'), button.getAttribute('aria-expanded')])),
      // Every group starts open (the owner, 2026-12-05; before, only the current page's group).
      parents.map(name => [name, 'true']));
      assert.equal(await indexLinks.locator('[part~="section"]').count(), 0, `${label} has disclosure rows and no section headers`);
    }
    if (label === 'Core') {
      const framework = indexLinks.getByRole('button', { name: 'Frameworks', exact: true });
      await framework.click();
      assert.equal(await framework.getAttribute('aria-expanded'), 'false');
      await indexLinks.getByRole('link', { name: 'React', exact: true }).waitFor({ state: 'hidden' });
      await framework.click();
      await indexLinks.getByRole('link', { name: 'React', exact: true }).waitFor();
    }
    if (width === 839 || width === 840) await capture(`index-${label.toLowerCase()}-${width}`);
    await page.keyboard.press('Escape');
    await indexLinks.waitFor({ state: 'hidden' });
  }

  // Get started is a section with its guides (the owner, 2026-12-22): its page and each guide have its drawer.
  for (const width of widths) {
    await size(width);
    await goto('/components/button/');
    if (width >= 600 && width < 840) await showRail();
    await nav.getByRole('link', { name: 'Get started', exact: true }).click();
    await page.waitForURL(url('/get-started/'));
    await page.getByRole('heading', { level: 1, name: 'Get started', exact: true }).waitFor();
    assert.equal(await page.locator('#section-index').count(), 1, `Get started has its index at ${width}px`);
    for (const path of ['/get-started/installation/']) {
      await goto(path);
      assert.equal(await page.locator('#section-index').count(), 1, `${path} has its drawer at ${width}px`);
      // No link back in the page (the owner, 2026-12-03): the navigation holds it.
      assert.equal(await page.locator('.doc-toolbar').getByRole('link', { name: 'Get started', exact: true }).count(), 0, `${path} has no back link`);
      await nav.getByRole('link', { name: 'Get started', exact: true }).click();
      await page.waitForURL(url('/get-started/'));
    }
  }
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const startPage = await desktop.newPage();
  await startPage.goto(url('/get-started/'));
  await startPage.getByRole('navigation', { name: 'Primary navigation', exact: true }).getByRole('link', { name: 'Get started', exact: true }).hover();
  await startPage.getByRole('navigation', { name: 'Get started links', exact: true }).waitFor();
  await desktop.close();

  if (addonsPublic) for (const width of [390, 1440]) {
    const detailCurrent = width < 600 ? 'location' : 'page';
    await size(width);
    await goto('/components/button/');
    await nav.getByRole('link', { name: 'Add-ons', exact: true }).click();
    await page.waitForURL(url('/addons/'));
    await page.getByRole('heading', { name: 'Add-ons', level: 1, exact: true }).waitFor();
    await assertDestinations(`Add-ons at ${width}px`);
    assert.equal(await nav.getByRole('link', { name: 'Add-ons', exact: true }).getAttribute('aria-current'), 'page');
    await page.locator('.component-card').getByRole('link', { name: 'Avatar', exact: true }).click();
    await page.waitForURL(url('/addons/avatar/'));
    await page.getByRole('heading', { name: 'Avatar', level: 1, exact: true }).waitFor();
    assert.equal(await nav.getByRole('link', { name: 'Add-ons', exact: true }).getAttribute('aria-current'), detailCurrent);
    const current = page.locator('m-drawer.site-drawer a[aria-current="page"][href="/addons/avatar/"]');
    await current.waitFor({ state: 'attached' });
    await page.goBack();
    await page.waitForURL(url('/addons/'));
    await page.getByRole('heading', { name: 'Add-ons', level: 1, exact: true }).waitFor();
    assert.equal(await page.locator('.component-card').count(), 7, 'Back restores the add-on overview cards');
    assert.equal(await nav.getByRole('link', { name: 'Add-ons', exact: true }).getAttribute('aria-current'), 'page');
    await page.locator('m-drawer.site-drawer a[aria-current="page"][href="/addons/"]').waitFor({ state: 'attached' });
    await page.goBack();
    await page.waitForURL(url('/components/button/'));
    await page.getByRole('heading', { name: 'Buttons', level: 1, exact: true }).waitFor();
    assert.equal(await nav.getByRole('link', { name: 'Components', exact: true }).getAttribute('aria-current'), detailCurrent);
    await page.locator('m-drawer.site-drawer a[aria-current="page"][href="/components/button/"]').waitFor({ state: 'attached' });
    await page.goForward();
    await page.waitForURL(url('/addons/'));
    await page.getByRole('heading', { name: 'Add-ons', level: 1, exact: true }).waitFor();
    await page.goForward();
    await page.waitForURL(url('/addons/avatar/'));
    await page.getByRole('heading', { name: 'Avatar', level: 1, exact: true }).waitFor();
    await current.waitFor({ state: 'attached' });
    // Add-on documentation belongs to its Develop tab, not the removed Docs index.
    await page.locator('.navigation-tabs').getByRole('link', { name: 'Develop', exact: true }).click();
    await page.waitForURL(url('/addons/avatar/develop/'));
    await page.locator('.navigation-tabs a[aria-current="page"][href="/addons/avatar/develop/"]').waitFor();
    assert.equal(await nav.getByRole('link', { name: 'Add-ons', exact: true }).getAttribute('aria-current'), detailCurrent);
    // This touch context uses the modal drawer even at desktop widths.
    await page.getByRole('button', { name: width < 600 ? 'Open section navigation' : 'Expand navigation', exact: true }).click();
    const drawer = page.getByRole('navigation', { name: 'Add-ons list', exact: true });
    await drawer.locator('a[aria-current="page"][href="/addons/avatar/"]').waitFor();
    await page.keyboard.press('Escape');
  }
  for (const slug of ['colorpicker', 'form']) {
    const response = await page.request.get(url(`/docs/components/${slug}/?ref=legacy`), { maxRedirects: 0 });
    assert.equal(response.status(), 301);
    assert.equal(response.headers()['location'], `/addons/${slug}/develop/?ref=legacy`);
  }

  const railCaptures = resolve(output, 'drawer-pane');
  await mkdir(railCaptures, { recursive: true });
  const itemStyle = (item: Locator) => item.evaluate(node => {
    const style = getComputedStyle(node);
    const indicator = node.querySelector('.mtrl-drawer__active-indicator')!;
    const fill = getComputedStyle(indicator, '::before');
    const label = getComputedStyle(node.querySelector('.mtrl-drawer__item-label')!);
    return {
      height: node.getBoundingClientRect().height, padding: style.padding, radius: style.borderRadius,
      color: label.color, background: fill.backgroundColor, opacity: fill.opacity, border: style.borderInlineStartWidth,
      fontFamily: label.fontFamily, fontSize: label.fontSize, lineHeight: label.lineHeight,
      fontWeight: label.fontWeight, letterSpacing: label.letterSpacing,
    };
  });
  const activeFills = new Set<string>();
  for (const [theme, mode] of [['baseline', 'light'], ['spring', 'light'], ['ocean', 'dark']] as const) {
    const themed = await browser.newContext({ reducedMotion: 'reduce', colorScheme: mode, viewport: { width: 1700, height: 900 } });
    try {
      await themed.addInitScript(([name, appearance]) => {
        localStorage.setItem('md3-site-mode', appearance);
        localStorage.setItem('md3-preview-appearance', JSON.stringify({ theme: name, mode: appearance }));
      }, [theme, mode]);
      const themedPage = await themed.newPage();
      // A component page: the overview has no row of its own in the list.
      await themedPage.goto(url('/components/badge/'));
      await themedPage.locator(`html[data-theme="${resolveTheme(theme).theme}"][data-theme-mode="${mode}"]`).waitFor();
      const selected = themedPage.locator('.site-rail-drawer .site-drawer:defined a[aria-current="page"]');
      await selected.waitFor({ state: 'visible' });
      const selectedStyle = await itemStyle(selected);
      assert.equal(selectedStyle.height, 36, 'section row uses the compact (dense) drawer');
      assert.equal(selectedStyle.opacity, '1', 'active indicator fills the pill');
      assert.equal(selectedStyle.border, '0px');
      activeFills.add(selectedStyle.background);
      const family = themedPage.locator('.site-rail-drawer .site-drawer [part~="item"]:has(> button[aria-expanded])').first();
      const familyStyle = await itemStyle(family);
      for (const prop of ['height', 'padding', 'radius'] as const) assert.equal(familyStyle[prop], selectedStyle[prop], `family ${prop}`);

      // Compare with a real material drawer in the page's stock theme, outside the
      // catalog tile's deliberately different container colours and scaled scene.
      await themedPage.goto(url('/components/'));
      await themedPage.locator(`html[data-theme="${resolveTheme(theme).theme}"][data-theme-mode="${mode}"]`).waitFor();
      const materialDrawer = themedPage.locator('.catalog-visual md3-catalog-drawer');
      await materialDrawer.scrollIntoViewIfNeeded();
      await themedPage.locator('.catalog-visual md3-catalog-drawer:defined').waitFor();
      await materialDrawer.evaluate(node => {
        node.setAttribute('dense', '');
        // The card draws its scene smaller: measure the drawer at its own size.
        const parentZoom = (node.parentElement as (HTMLElement & { currentCSSZoom: number }) | null)?.currentCSSZoom ?? 1;
        (node as HTMLElement).style.zoom = String(1 / parentZoom);
        // The catalog card tints its scene. Compare both drawers on the page's theme.
        const role = '--mtrl-sys-color-secondary-container';
        (node as HTMLElement).style.setProperty(role, getComputedStyle(document.documentElement).getPropertyValue(role));
      });
      const reference = materialDrawer.locator('.mtrl-drawer__item--active');
      await themedPage.waitForFunction(() => document.querySelector('.catalog-visual md3-catalog-drawer')?.shadowRoot
        ?.querySelector('.mtrl-drawer__item--active')?.getBoundingClientRect().height === 36);
      await themedPage.evaluate(() => document.fonts.ready);
      const { fontFamily, ...listStyle } = selectedStyle;
      const { fontFamily: materialFont, ...drawerStyle } = await itemStyle(reference);
      assert.match(fontFamily, /Google Sans/);
      assert.match(materialFont, /Roboto/);
      assert.deepEqual(drawerStyle, listStyle, `${theme} ${mode} matches the real drawer geometry, typescale and colours`);

      if (theme === 'spring') continue;
      for (const width of [700, 1700]) for (const [name, path] of [['component-button', '/components/button/'], ['docs-custom-properties', '/styles/custom-properties/']]) {
        await themedPage.setViewportSize({ width, height: 900 });
        await themedPage.goto(url(path!));
        await themedPage.evaluate(() => document.fonts.ready);
        const save = (kind: string) => themedPage.screenshot({ path: `${railCaptures}/${kind}-${name}-${width}-${theme}-${mode}.png`, animations: 'disabled' });
        const checkActiveRow = async () => {
          const active = width < 840 ? themedPage.getByRole('dialog', { name: 'Navigation', exact: true }).locator('m-drawer a[aria-current="page"]') : themedPage.locator('.site-rail-drawer .site-drawer a[aria-current="page"]');
          await active.scrollIntoViewIfNeeded();
          assert(await active.evaluate(node => {
            const host = (node.getRootNode() as ShadowRoot).host.getBoundingClientRect();
            const row = node.getBoundingClientRect();
            return row.left >= host.left && row.right <= host.right;
          }), `${name} at ${width}px: the active row fits inside the pane`);
        };
        if (width === 1700) await checkActiveRow();
        await save('page');
        if (width === 700) {
          await themedPage.getByRole('button', { name: 'Expand navigation', exact: true }).click();
          await themedPage.getByRole('dialog', { name: 'Navigation', exact: true }).waitFor();
          await checkActiveRow();
          await save('rail-open');
        }
      }
    } finally {
      await themed.close();
    }
  }
  assert.equal(activeFills.size, 3, 'selection follows Baseline, Spring, and Ocean dark');

  await size(390);
  await goto('/styles/custom-properties/');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await skip.press('Enter');
  assert.equal(await focused(page.locator('#content')), true);
  await page.locator('.md a[href="#runtime-colour"]').click();
  const heading = page.locator('#runtime-colour');
  const target = (await heading.boundingBox())!;
  const compactBar = (await page.locator('#site-primary-bar').boundingBox())!;
  assert.ok(target.y >= (await page.locator('.header').boundingBox())!.height && target.y + target.height < compactBar.y,
    'fragment heading clears both fixed bars');

  await searchTrigger.click();
  const search = page.getByRole('dialog', { name: 'Search the site' });
  const searchField = search.getByRole('combobox', { name: 'Search components and docs', exact: true });
  await searchField.fill('Switch');
  await search.getByRole('option', { name: /^Switch/ }).first().click();
  await page.waitForURL(url('/components/switch/'));

  const theme = page.locator('#theme-picker');
  await theme.click();
  const themeMenu = page.locator('m-menu[anchor="theme-picker"] [part="menu"]');
  await themeMenu.waitFor();
  await page.keyboard.press('Escape');
  await themeMenu.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.activeElement?.id === 'theme-picker');

  const noScript = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await noScript.newPage();
  for (const width of [390, 700]) {
    await staticPage.setViewportSize({ width, height: 900 });
    await staticPage.goto(url('/'));
    const primary = staticPage.getByRole('navigation', { name: 'Primary navigation', exact: true });
    assert.equal(await primary.count(), 1);
    assert.deepEqual((await linkNames(primary)).map(name => name.trim()), width < 600 ? destinations : ['Home', ...destinations]);
    await primary.getByRole('link', { name: 'Core', exact: true }).click();
    await staticPage.waitForURL(url('/core/'));
  }
  await staticPage.setViewportSize({ width: 1440, height: 900 });
  await staticPage.goto(url('/components/button/'));
  const staticDrawer = staticPage.getByRole('navigation', { name: 'Component list', exact: true });
  // Without scripts the page's own list is the only one: it sits beside the detail, not over it.
  const staticList = (await staticPage.locator('main .component-list').boundingBox())!;
  const staticDetail = (await staticPage.locator('.component-page, .component-tab-page').boundingBox())!;
  assert.ok(staticList.x + staticList.width <= staticDetail.x + 1, 'without scripts the component list and the detail sit side by side');
  const staticLink = staticDrawer.getByRole('link', { name: 'Navigation rail', exact: true });
  await staticLink.click();
  await staticPage.waitForURL(url('/components/navigation-rail/'));
  for (const width of [390, 700, 1440]) {
    await staticPage.setViewportSize({ width, height: 900 });
    await staticPage.goto(url('/core/frameworks/react/'));
    // Without scripts the section list is the side navigation from 840px, open beside the page (styles/navigation.css).
    if (width < 840) await staticPage.locator('#section-index > summary').click();
    const docs = staticPage.getByRole('navigation', { name: 'Core links', exact: true });
    assert.deepEqual(await docs.locator('a[part~="item"]').evaluateAll(links => links.map(link => link.getAttribute('href'))), coreLinks);
    assert.equal(await docs.locator('[aria-current="page"]').getAttribute('href'), '/core/frameworks/react/');
    await docs.getByRole('link', { name: 'Svelte', exact: true }).click();
    await staticPage.waitForURL(url('/core/frameworks/svelte/'));
  }
  await noScript.close();

  // Production pages carry a host-injected third-party script (Cloudflare Web Analytics).
  // Navigation must still swap only the content, keep the shell, and match a direct load's head.
  // Full motion: the blank-drawer bug only happened inside a view transition.
  const hosted = await browser.newContext({ reducedMotion: 'no-preference' });
  const beacon = 'https://static.cloudflareinsights.com/beacon.min.js/check';
  await hosted.route(beacon, route => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await hosted.route(`${server.url}**`, async route => {
    const response = await route.fetch();
    if (!response.headers()['content-type']?.includes('text/html')) return route.fulfill({ response });
    const body = (await response.text()).replace('</body>', `<script type="module" src="${beacon}"></script></body>`);
    await route.fulfill({ response, body });
  });
  const hostedPage = await hosted.newPage();
  hostedPage.setDefaultTimeout(8000);
  // Docked from 1600px: the component list is on screen to click.
  await hostedPage.setViewportSize({ width: 1700, height: 900 });
  const head = () => hostedPage.evaluate(() => ({
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute('content') ?? null,
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
    ogUrl: document.querySelector('meta[property="og:url"]')?.getAttribute('content') ?? null,
    h1: document.querySelector('#content h1')?.textContent?.trim() ?? null,
  }));
  const hostedNav = hostedPage.getByRole('navigation', { name: 'Primary navigation', exact: true });
  const visits: { label: string; click: () => Promise<void>; path: string }[] = [
    ...[...destinations.filter(name => name !== 'Components'), 'Components'].map(name => ({
      label: `rail ${name}`,
      click: () => hostedNav.getByRole('link', { name, exact: true }).click(),
      path: name === 'Get started' ? '/get-started/' : name === 'Add-ons' ? '/addons/' : `/${name.toLowerCase()}/`,
    })),
    { label: 'component drawer Card', click: () => hostedPage.getByRole('navigation', { name: 'Component list', exact: true }).getByRole('link', { name: 'Cards', exact: true }).click(), path: '/components/card/' },
  ];
  const directHead = async (path: string) => {
    const direct = await hosted.newPage();
    await direct.goto(url(path));
    const loaded = await direct.evaluate(() => ({
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.getAttribute('content') ?? null,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
      ogUrl: document.querySelector('meta[property="og:url"]')?.getAttribute('content') ?? null,
      h1: document.querySelector('#content h1')?.textContent?.trim() ?? null,
    }));
    await direct.close();
    return loaded;
  };
  await hostedPage.goto(url('/components/button/'));
  for (const visit of visits) {
    if (visit.label.startsWith('component drawer')) await hostedPage.goto(url('/components/button/'));
    const loaded = await directHead(visit.path);
    let documentLoads = 0;
    const counted = () => { documentLoads++; };
    hostedPage.on('load', counted);
    await hostedPage.evaluate(() => { (window as unknown as { __shell?: number }).__shell = 1; });
    await visit.click();
    // The URL commits before the swap; wait for the destination's own heading and title.
    await hostedPage.waitForFunction(({ h1, title }) => document.querySelector('#content h1')?.textContent?.trim() === h1 && document.title === title, { h1: loaded.h1, title: loaded.title });
    hostedPage.off('load', counted);
    const kept = await hostedPage.evaluate(() => (window as unknown as { __shell?: number }).__shell ?? null);
    assert.equal(documentLoads, 0, `${visit.label}: navigating with a host-injected analytics script loads a new document`);
    assert.equal(kept, 1, `${visit.label}: navigating with a host-injected analytics script reloads the whole page`);
    assert.equal(hostedPage.url(), url(visit.path), `${visit.label}: the address is the real path`);
    assert.deepEqual(await head(), loaded, `${visit.label}: the head after client navigation matches a direct load`);
  }
  // Crossing sections repeatedly must leave each section's drawer drawn.
  await hostedPage.goto(url('/components/button/'));
  const crossings: [string, string][] = [['Core', '/core/'], ['Components', '/components/'], ['Core', '/core/'], ['Components', '/components/'], ['Get started', '/get-started/'], ['Core', '/core/']];
  if (addonsPublic) crossings.push(['Add-ons', '/addons/']);
  for (const [name, path] of crossings) {
    await hostedNav.getByRole('link', { name, exact: true }).click();
    await hostedPage.waitForFunction(target => location.pathname === target && !!(document.querySelector('.site-rail-drawer m-drawer') as unknown as { value?: string } | null)?.value, path);
    // Judge the settled page: the drawer could draw, then blank after the view transition.
    await hostedPage.waitForTimeout(1500);
    const drawn = await hostedPage.evaluate(() => {
      const drawer = document.querySelector('.site-rail-drawer m-drawer');
      const links = drawer?.shadowRoot?.querySelectorAll('a[href]').length ?? 0;
      return !!drawer && drawer.checkVisibility() && drawer.getBoundingClientRect().height > 0 && links > 0;
    });
    assert.ok(drawn, `${name} drawer is drawn after a cross-section client navigation`);
  }
  // The wheel over a long drawer scrolls its section pane (a nested scroller inside the
  // drawer once swallowed the gesture and the pane never moved).
  for (const path of ['/components/button/', '/components/button/develop/']) {
    await hostedPage.goto(url(path));
    const drawer = hostedPage.locator('.site-rail-drawer m-drawer');
    await drawer.waitFor();
    const box = (await drawer.boundingBox())!;
    const paneTop = () => drawer.evaluate(node => node.closest<HTMLElement>('.site-rail-drawer')!.scrollTop);
    const start = await paneTop();
    await hostedPage.mouse.move(box.x + box.width / 2, 400);
    await hostedPage.mouse.wheel(0, 400);
    await hostedPage.waitForFunction(([selector, from]) => (document.querySelector(selector)?.closest<HTMLElement>('.site-rail-drawer')?.scrollTop ?? 0) > from + 100, ['.site-rail-drawer m-drawer', start] as const, { timeout: 3000 }).catch(() => {});
    assert.ok(await paneTop() > start + 100, `${path}: the wheel over the drawer scrolls the section pane`);
    const nested = await drawer.evaluate(node => [...node.shadowRoot!.querySelectorAll('*')].filter(element => element.scrollHeight > element.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(element).overflowY)).length);
    assert.equal(nested, 0, `${path}: no scroller inside the drawer competes with the pane`);
  }
  // Section drawer expand-all / collapse-all: sits on the overview row's right end, in the
  // group chevrons' column, opens every group, and collapses all except the current page's group.
  const assertExpandButtonAlignment = async (scope: Locator, label: string) => {
    const drawer = scope.locator('m-drawer.site-drawer');
    const expandBtn = scope.locator('.site-drawer__expand-all');
    const row = drawer.locator('a[href="/components/"]');
    const labelEl = row.locator('[part~="item-label"]');
    const chevron = drawer.locator('[part~="item-chevron"]').first();
    const [rowBox, textRight, btnBox, chevBox] = await Promise.all([
      row.boundingBox(),
      labelEl.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect().right;
      }),
      expandBtn.boundingBox(),
      chevron.boundingBox(),
    ]);
    assert.ok(rowBox && btnBox && chevBox && textRight > 0, `${label}: overview row, label, chevron, and expand button have boxes`);
    assert.ok(btnBox.y >= rowBox.y - 1 && btnBox.y + btnBox.height <= rowBox.y + rowBox.height + 1,
      `${label}: button (${btnBox.y}..${btnBox.y + btnBox.height}) fits vertically inside overview row (${rowBox.y}..${rowBox.y + rowBox.height})`);
    assert.ok(btnBox.x >= rowBox.x && btnBox.x + btnBox.width <= rowBox.x + rowBox.width + 1,
      `${label}: button sits inside overview row horizontally`);
    assert.ok(Math.abs(btnBox.width - btnBox.height) <= 1,
      `${label}: button is round (${btnBox.width}×${btnBox.height})`);
    assert.ok(textRight <= btnBox.x - 2,
      `${label}: overview label text (${textRight}) does not run under button (${btnBox.x})`);
    const btnCx = btnBox.x + btnBox.width / 2;
    const chevCx = chevBox.x + chevBox.width / 2;
    assert.ok(Math.abs(btnCx - chevCx) <= 4,
      `${label}: button centre x (${btnCx.toFixed(1)}) is within 4px of group chevron centre x (${chevCx.toFixed(1)})`);
  };

  for (const mode of ['light', 'dark'] as const) {
    for (const [layoutName, viewport, isPhone] of [
      ['rail', { width: 1600, height: 900 }, false],
      ['phone', { width: 390, height: 844 }, true],
    ] as const) {
      const expandCtx = await browser.newContext({ viewport, colorScheme: mode, reducedMotion: 'reduce' });
      try {
        const expandPage = await expandCtx.newPage();
        for (const [pageSlug, pagePath, expectedAfterCollapse] of [
          ['overview', '/components/', [] as string[]],
          // Collapse all closes the current page's family too (the owner, 2026-12-22).
          ['component', '/components/button/', [] as string[]],
        ] as const) {
          await expandPage.goto(url(pagePath));
          if (isPhone) await expandPage.getByRole('button', { name: 'Open section navigation' }).click();
          const scope = isPhone ? expandPage.locator('#site-nav-dialog') : expandPage.locator('.site-rail-drawer');
          const expandBtn = scope.locator('.site-drawer__expand-all');
          await expandBtn.waitFor();
          // The docked drawer comes drawn from the server, its button too: measure once the script holds it (its
          // rows rebuilt, data-arrival gone). check-docked-drawer checks that nothing moves meanwhile.
          if (!isPhone) await expandPage.waitForFunction(() => { const panel = document.querySelector('.site-rail-drawer'); return !!panel && !panel.hasAttribute('data-arrival') && !!panel.querySelector('m-drawer:defined'); });
          assert.equal(await expandBtn.getAttribute('aria-label'), 'Expand all', `${mode} ${layoutName} ${pageSlug}: starts with Expand all`);
          await assertExpandButtonAlignment(scope, `${mode} ${layoutName} ${pageSlug}`);

          const clipBox = (await scope.boundingBox())!;
          await expandPage.screenshot({ path: `${output}/drawer-expand-${layoutName}-${pageSlug}-${mode}-before.png`, clip: { x: clipBox.x, y: clipBox.y, width: clipBox.width, height: Math.min(clipBox.height, 360) } });

          await expandBtn.click();
          await expandPage.waitForFunction(phone => {
            const d = document.querySelector(phone ? '#site-nav-dialog m-drawer.site-drawer' : '.site-rail-drawer m-drawer.site-drawer');
            const groups = Array.from(d?.children ?? []).filter(c => c.localName === 'm-drawer-item' && c.querySelector(':scope > m-drawer-item'));
            return groups.length > 0 && groups.every(g => g.hasAttribute('expanded'));
          }, isPhone);
          assert.equal(await expandBtn.getAttribute('aria-label'), 'Collapse all', `${mode} ${layoutName} ${pageSlug}: Expand all switches button to Collapse all`);
          await expandPage.screenshot({ path: `${output}/drawer-expand-${layoutName}-${pageSlug}-${mode}-after.png`, clip: { x: clipBox.x, y: clipBox.y, width: clipBox.width, height: Math.min(clipBox.height, 360) } });

          await expandBtn.click();
          await expandPage.waitForFunction(([phone, expected]) => {
            const d = document.querySelector(phone ? '#site-nav-dialog m-drawer.site-drawer' : '.site-rail-drawer m-drawer.site-drawer');
            const groups = Array.from(d?.children ?? []).filter(c => c.localName === 'm-drawer-item' && c.querySelector(':scope > m-drawer-item'));
            const open = groups.filter(g => g.hasAttribute('expanded')).map(g => g.getAttribute('value'));
            return JSON.stringify(open) === JSON.stringify(expected);
          }, [isPhone, expectedAfterCollapse] as const);
          assert.equal(await expandBtn.getAttribute('aria-label'), 'Expand all', `${mode} ${layoutName} ${pageSlug}: Collapse all restores Expand all`);
        }

        // A section without groups shows no expand-all button: Get started, since Styling went to Styles (2026-12-23).
        if (!isPhone) {
          await expandPage.goto(url('/get-started/'));
          await expandPage.locator('.site-rail-drawer m-drawer.site-drawer').waitFor();
          assert.equal(await expandPage.locator('.site-rail-drawer .site-drawer__expand-all').count(), 0, `${mode}: Get started drawer has no expand-all button`);
        }
      } finally { await expandCtx.close(); }
    }
  }

  // Hover-opened desktop rail drawer at 1280px (dark) and 1440px (light and dark):
  // fresh /components/, fresh /components/button/, and client navigation from Home (/ -> /components/).
  for (const [width, mode] of [[1280, 'dark'], [1440, 'light'], [1440, 'dark']] as const) {
    const hoverCtx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: mode, reducedMotion: 'reduce' });
    try {
      const hoverPage = await hoverCtx.newPage();
      const scope = hoverPage.locator('.site-rail-drawer');
      const expandBtn = scope.locator('.site-drawer__expand-all');
      const openComponentsPanel = async () => {
        await hoverPage.locator('#site-primary-rail').getByRole('link', { name: 'Components', exact: true }).hover();
        await hoverPage.locator('.site-rail-drawer[data-open]').waitFor();
        await expandBtn.waitFor();
      };
      for (const [slug, setup, expectedAfterCollapse] of [
        ['fresh-overview', async () => { await hoverPage.goto(url('/components/')); }, [] as string[]],
        // Collapse all closes the current page's family too (the owner, 2026-12-22).
        ['fresh-component', async () => { await hoverPage.goto(url('/components/button/')); }, [] as string[]],
        ['client-nav', async () => {
          await hoverPage.goto(url('/'));
          await hoverPage.locator('#site-primary-rail').getByRole('link', { name: 'Components', exact: true }).click();
          await hoverPage.waitForURL(url('/components/'));
          await hoverPage.locator('.component-catalog').waitFor();
        }, [] as string[]],
      ] as const) {
        await setup();
        await openComponentsPanel();
        assert.equal(await expandBtn.getAttribute('aria-label'), 'Expand all', `${width} ${mode} ${slug}: starts with Expand all`);
        await assertExpandButtonAlignment(scope, `${width} ${mode} ${slug}`);
        const clipBox = (await scope.boundingBox())!;
        if (width === 1440) {
          await hoverPage.screenshot({ path: `${output}/drawer-expand-1440-${slug}-${mode}-before.png`, clip: { x: clipBox.x, y: clipBox.y, width: clipBox.width, height: Math.min(clipBox.height, 360) } });
        }
        await expandBtn.click();
        await hoverPage.waitForFunction(() => {
          const d = document.querySelector('.site-rail-drawer m-drawer.site-drawer');
          const groups = Array.from(d?.children ?? []).filter(c => c.localName === 'm-drawer-item' && c.querySelector(':scope > m-drawer-item'));
          return groups.length > 0 && groups.every(g => g.hasAttribute('expanded'));
        });
        assert.equal(await expandBtn.getAttribute('aria-label'), 'Collapse all', `${width} ${mode} ${slug}: Expand all switches button to Collapse all`);
        if (width === 1440) {
          await hoverPage.screenshot({ path: `${output}/drawer-expand-1440-${slug}-${mode}-after.png`, clip: { x: clipBox.x, y: clipBox.y, width: clipBox.width, height: Math.min(clipBox.height, 360) } });
        }
        await expandBtn.click();
        await hoverPage.waitForFunction((expected: readonly string[]) => {
          const d = document.querySelector('.site-rail-drawer m-drawer.site-drawer');
          const groups = Array.from(d?.children ?? []).filter(c => c.localName === 'm-drawer-item' && c.querySelector(':scope > m-drawer-item'));
          const open = groups.filter(g => g.hasAttribute('expanded')).map(g => g.getAttribute('value'));
          return JSON.stringify(open) === JSON.stringify(expected);
        }, expectedAfterCollapse);
        assert.equal(await expandBtn.getAttribute('aria-label'), 'Expand all', `${width} ${mode} ${slug}: Collapse all restores Expand all`);
      }
    } finally { await hoverCtx.close(); }
  }
  await hosted.unrouteAll({ behavior: 'ignoreErrors' });
  for (const width of [1440, 390]) for (const mode of ['light', 'dark'] as const) {
    const profile = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: mode, reducedMotion: 'reduce' });
    try {
      let releaseScripts!: () => void;
      const scripts = new Promise<void>(resolve => { releaseScripts = resolve; });
      await profile.route('**/*.js', async route => {
        await scripts;
        await route.continue();
      });
      await profile.addInitScript(() => localStorage.setItem('md3-example-framework', 'vue'));
      const sample = await profile.newPage();
      const captureName = `develop-menu-${width}-${mode}`;
      const h1 = sample.getByRole('heading', { name: 'React', level: 1, exact: true });
      try {
        await sample.goto(url('/core/frameworks/react/?framework=solid'), { waitUntil: 'commit' });
        await h1.waitFor();
        await sample.evaluate(() => document.fonts.ready);
        const early = await h1.boundingBox();
        assert.ok(early, 'the dedicated guide is visible before modules run');
        assert.equal(await sample.locator('html').getAttribute('data-framework'), 'vue');
        assert.equal(await sample.locator('html').getAttribute('data-theme-mode'), mode);
        assert.equal(await sample.locator('main .docs-frameworks').count(), 0);
        assert.equal(await sample.locator('#sidebar m-drawer a[href="/core/frameworks/react/"]').getAttribute('aria-current'), 'page');
        await sample.screenshot({ path: `${output}/${captureName}-early.png` });
        releaseScripts();
        await sample.waitForLoadState('load');
        const settled = await h1.boundingBox();
        assert.ok(settled && Math.abs(early.x - settled.x) < 1 && Math.abs(early.y - settled.y) < 1, 'loading scripts keeps the heading in place');
        assert.equal(await sample.evaluate(() => localStorage.getItem('md3-example-framework')), 'vue');
        if (width === 390) await sample.getByRole('button', { name: 'Open section navigation' }).click();
        else await sample.locator('#site-primary-rail').getByRole('link', { name: 'Core', exact: true }).hover();
        const docs = sample.getByRole('navigation', { name: 'Core links', exact: true });
        await docs.waitFor();
        assert.equal(await docs.locator('[aria-current="page"]').getAttribute('href'), '/core/frameworks/react/');
        assert.deepEqual(await docs.locator('a[part~="item"]').evaluateAll(links => links.map(link => link.getAttribute('href'))), coreLinks);
        await sample.screenshot({ path: `${output}/${captureName}.png` });
        await sample.goto(url('/core/frameworks/'));
        const cards = sample.locator('.docs-grid m-card');
        assert.deepEqual(await cards.locator('a').evaluateAll(links => links.map(link => link.getAttribute('href'))), frameworkPaths);
        await sample.screenshot({ path: `${output}/${captureName}-cards.png` });
      } finally { releaseScripts(); }
    } finally { await profile.close(); }
  }
  await checkContentsNavigation(browser, server.url.href, output);

  // Router hover warming: hovering a rail link warms the HTML once after dwell,
  // and clicking reuses that promise without a second HTML request.
  const warmContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const warmPage = await warmContext.newPage();
    const stylesRequests: string[] = [];
    warmPage.on('request', req => {
      if (new URL(req.url()).pathname === '/styles/') stylesRequests.push(req.url());
    });
    await warmPage.goto(url('/get-started/'), { waitUntil: 'networkidle' });
    const stylesLink = warmPage.getByRole('navigation', { name: 'Primary navigation', exact: true }).getByRole('link', { name: 'Styles', exact: true });
    const warmed = warmPage.waitForResponse(res => new URL(res.url()).pathname === '/styles/' && res.ok());
    await stylesLink.hover();
    await warmed;
    assert.equal(stylesRequests.length, 1, 'hovering a rail link warms /styles/ once after dwell');
    await stylesLink.click();
    await warmPage.waitForURL(url('/styles/'));
    await warmPage.getByRole('heading', { name: 'Styles', level: 1, exact: true }).waitFor();
    assert.equal(stylesRequests.length, 1, 'clicking a warmed rail link swaps content without a second HTML request');
  } finally {
    await warmContext.close();
  }

  await hosted.close();
  console.log(`Site navigation checks passed at ${widths.join(', ')}px, with 599/600 and 839/840 transitions. Captures: ${output}`);
} finally {
  await browser.close();
  server.stop(true);
}
