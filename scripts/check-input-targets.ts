import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Browser, Locator, Page } from 'playwright';
import * as panel from './panel-driver';

const widths = [360, 390, 412, 700, 840, 1024, 1440];
const targetSize = 48;
/** A dense drawer's section toggle: 48 wide, as tall as its 36dp row, so it takes no tap from the next row (the owner, 2026-11-29). */
const denseToggleHeight = 36;

export async function checkTargets(targets: Locator, description: string, allowEmpty = false) {
  if (!allowEmpty) await targets.first().waitFor();
  // Hit testing needs the drawer to have finished moving into view.
  const disclosures = targets.and(targets.page().locator('m-drawer[dense] [part~="item-toggle"]'));
  for (const disclosure of await disclosures.all()) {
    if (await disclosure.isVisible()) await disclosure.scrollIntoViewIfNeeded();
  }
  const targetBoxes = await targets.evaluateAll((nodes, { layout, targetSize, denseToggleHeight }) => nodes.flatMap(node => {
    // A long list does not fit the window: each disclosure is measured where it can be hit.
    if (node.matches('[part~="item-toggle"]')) node.scrollIntoView({ block: 'center', behavior: 'instant' });
    if (node.matches(':disabled, [aria-disabled="true"]') || layout && node.matches('[type="file"], [tabindex="-1"][aria-hidden="true"]')) return [];
    // Follow the hosts when checking whether a shadow control is in a demo or
    // behind a modal. These scopes have their own checks.
    for (let ancestor: Element | null = node; layout && ancestor;) {
      if (ancestor.matches('.colour-lab-stage, .catalog-visual, [inert], [aria-hidden="true"]')) return [];
      const root = ancestor.getRootNode();
      ancestor = ancestor.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
    }
    const original = node.getBoundingClientRect();
    if (!original.width || !original.height || getComputedStyle(node).visibility === 'hidden') return [];
    const field = node.matches('.mtrl-text-field__input') ? node.closest('.mtrl-select') ?? node.closest('[part~="field"]') : null;
    const label = node instanceof HTMLInputElement && ['checkbox', 'radio'].includes(node.type)
      && !node.matches('.mtrl-switch__input') ? node.labels?.[0] : null;
    const target = field ?? label ?? node;
    const bounds = target.getBoundingClientRect();
    const root = target.getRootNode();
    if (target.matches('[part~="item-toggle"]') && root instanceof ShadowRoot && root.host.matches('m-drawer[dense]')) {
      // The round disclosure is smaller than its hit area. Test real points,
      // including nested shadow roots, rather than trusting its CSS outset.
      const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
      const containsPoint = (px: number, py: number) => {
        let hit = document.elementFromPoint(px, py);
        while (hit?.shadowRoot) {
          const inner = hit.shadowRoot.elementFromPoint(px, py);
          if (!inner || inner === hit) break;
          hit = inner;
        }
        return !!hit && (hit === target || target.contains(hit));
      };
      const span = (horizontal: boolean) => {
        if (!containsPoint(x, y)) return 0;
        let total = 0;
        for (const direction of [-1, 1]) {
          let inside = 0, outside = 64;
          for (let attempt = 0; attempt < 14; attempt++) {
            const distance = (inside + outside) / 2;
            if (containsPoint(x + (horizontal ? direction * distance : 0), y + (horizontal ? 0 : direction * distance))) inside = distance;
            else outside = distance;
          }
          total += inside;
        }
        return total;
      };
      return [{ width: span(true), height: span(false), name: node.getAttribute('aria-label') || node.textContent?.trim() || node.localName, minHeight: denseToggleHeight }];
    }
    const hitPart = target.matches('.mtrl-chip__action') ? '::before'
      : target.matches('.component-card h3 a, .doc-card h3 a, .mtrl-button, .mtrl-icon-button, .site-icon-button, .mtrl-drawer__item, .mtrl-menu__item, .mtrl-select, [part~="field"], .mtrl-slider__container, [part~="toggle-type"], [part~="cancel"], [part~="confirm"], .mtrl-text-field__trailing-icon')
        ? '::after' : null;
    const hit = hitPart && getComputedStyle(target, hitPart);
    const expanded = hit && hit.content !== 'none' && hit.pointerEvents !== 'none';
    let minHeight = targetSize;
    if (matchMedia('(min-width: 600px)').matches && root instanceof ShadowRoot) {
      // The owner (2026-12-04) accepts 36px for dense section links until floor/material#864 is fixed.
      if (root.host.matches('m-drawer[dense]') && target.matches('a[href].mtrl-drawer__item--selectable[part~="item"]')) minHeight = 36;
      // The owner chose compact menus from 600px (2026-12-03 and 2026-12-04). Keep their 44px floor until floor/material#864 is fixed.
      if (root.host.matches('m-menu[dense]') && target.matches('.mtrl-menu__item')) minHeight = 44;
    }
    return [{
      width: Math.max(bounds.width, expanded ? parseFloat(hit.width) || 0 : 0),
      height: Math.max(bounds.height, expanded ? parseFloat(hit.height) || 0 : 0),
      name: node.getAttribute('aria-label') || node.textContent?.trim() || node.localName,
      minHeight,
    }];
  }), { layout: allowEmpty, targetSize, denseToggleHeight });
  assert(allowEmpty || targetBoxes.length > 0, `${description}: no visible controls`);
  const undersized = targetBoxes.filter(({ width, height, minHeight }) => width < targetSize - 0.1 || height < minHeight - 0.1);
  assert.deepEqual(undersized, [], `${description}: actual targets must be at least 48px wide and meet their minimum height in pixels`);
}

async function edge(page: Page, target: Locator, input: 'touch' | 'pointer', side: 'left' | 'right' | 'top' | 'top-right' = 'top') {
  await target.evaluate(node => node.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
  const box = await target.boundingBox();
  assert(box, `${page.viewportSize()?.width}px ${new URL(page.url()).pathname}: ${input} target ${target} has no bounds`);
  const x = box.x + box.width / 2 + (side === 'left' ? 2 - Math.max(targetSize, box.width) / 2
    : side.endsWith('right') ? Math.max(targetSize, box.width) / 2 - 2 : 0);
  const y = box.y + box.height / 2 + (side.startsWith('top') ? 2 - Math.max(targetSize, box.height) / 2 : 0);
  await (input === 'touch' ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
}

export async function checkVisualControlSizes(page: Page) {
  await panel.openSettings(page);
  const config = page.locator('#configuration');
  const scenario = config.getByRole('combobox', { name: 'Scenario', exact: true });
  const size = config.locator('m-button-group[data-group-for="size"]');
  const controls = [
    { name: 'select', control: scenario, height: 40 },
    { name: 'text field', control: config.getByRole('textbox', { name: 'Text', exact: true }), height: 40 },
    { name: 'XS button group', control: size, height: 32 },
    { name: 'XS button', control: size.getByRole('button', { name: 'M', exact: true }), height: 32 },
    { name: 'theme icon button', control: page.locator('#theme-picker button[part~="icon-button"]'), height: 40 },
    { name: 'mode icon button', control: page.locator('#theme-toggle button[part~="icon-button"]'), height: 40 },
  ];
  if (page.viewportSize()!.width === 1440) controls.push({ name: 'select row', control: config.locator('.ui-row:has(#scenario)'), height: 40 });
  const actual = await Promise.all(controls.map(async ({ name, control }) => [name, (await control.boundingBox())?.height]));
  assert.deepEqual(Object.fromEntries(actual), Object.fromEntries(controls.map(({ name, height }) => [name, height])), 'Material visual heights');
}

async function checkPickers(page: Page, base: string, width: number, captures: string) {
  for (const kind of ['date', 'time'] as const) {
    await page.goto(new URL(`components/${kind}picker/playground/`, base).href);
    const fields = page.locator(`#configuration m-text-field[data-picker="${kind}"]:not([disabled])`);
    const triggers = fields.locator('button[part~="trailing-icon"]');
    await checkTargets(triggers, `${width}px ${kind} picker triggers`);
    const trigger = triggers.first();
    await edge(page, trigger, 'touch');
    const popup = page.locator(`m-${kind}picker[data-panel-picker]`).getByRole('dialog');
    await popup.waitFor();
    await checkTargets(popup.locator('button:visible'), `${width}px ${kind} picker buttons`);
    if (width === 360 || width === 1440) {
      await page.screenshot({ path: `${captures}/${kind}-picker-${width}.png`, animations: 'disabled' });
    }
    await page.keyboard.press('Escape');
    await popup.waitFor({ state: 'hidden' });
    assert(await trigger.evaluate(node => node.matches(':focus-visible')), `${width}px ${kind} picker did not return visible focus`);
  }
}

export async function checkInputTargets(browser: Browser, base: string, output: string) {
  const captures = resolve(output, 'input-targets');
  await mkdir(captures, { recursive: true });
  for (const width of widths) {
    console.log(`Checking input targets at ${width}px`);
    const context = await browser.newContext({ hasTouch: true, reducedMotion: 'reduce', viewport: { width, height: 900 } });
    try {
      const page = await context.newPage();
      await page.addInitScript(() => {
        const ready = () => { document.documentElement.dataset.inputRouteReady = location.pathname; };
        addEventListener('load', ready, { once: true });
        document.addEventListener('md3:navigated', ready);
      });
      const errors: string[] = [];
      page.setDefaultTimeout(10000);
      page.on('pageerror', error => errors.push(error.message));
      const arrived = async (path: string) => {
        const url = new URL(path, base);
        await page.waitForURL(url.href);
        await page.waitForFunction(pathname => document.documentElement.dataset.inputRouteReady === pathname, url.pathname);
      };
      // A component page opens with its settings closed: they are opened to reach the controls.
      const goto = async (path: string) => {
        await page.goto(new URL(path, base).href);
        if (/^\/components\/[a-z-]+\/$/.test(path)) await panel.openSettings(page);
      };
      // The search button is material's: its inner button carries the 48px touch area (::after).
      const search = page.locator('#search-trigger button.mtrl-button');
      const theme = page.locator('#theme-picker button[part~="icon-button"]');
      const mode = page.locator('#theme-toggle button[part~="icon-button"]');
      const searchDialog = page.getByRole('dialog', { name: 'Search the site' });
      const nav = page.getByRole('navigation', { name: 'Primary navigation', exact: true });
      await goto('/');
      // Wait until the search trigger is visible and stable through its upgrade before measuring it.
      await search.click({ trial: true });
      await checkTargets(search, `${width}px search trigger`);
      await checkTargets(theme, `${width}px theme trigger`);
      await checkTargets(mode, `${width}px mode trigger`);
      await edge(page, search, 'touch', 'right');
      const query = searchDialog.getByRole('combobox');
      await checkTargets(query, `${width}px search input`);
      await query.fill('dialog');
      const results = searchDialog.getByRole('option');
      // Until the results arrive the options are the search's shortcuts (Get started, Develop…): wait for them.
      const answered = () => results.filter({ hasText: 'Time pickers' }).first().waitFor();
      await answered();
      await checkTargets(results, `${width}px search results`);
      const active = await query.getAttribute('aria-activedescendant');
      await query.press('ArrowDown');
      assert.notEqual(await query.getAttribute('aria-activedescendant'), active, 'ArrowDown selects the next search result');
      // Escape empties the query, then closes the search.
      await page.keyboard.press('Escape');
      assert.equal(await query.inputValue(), '');
      await page.keyboard.press('Escape');
      await searchDialog.waitFor({ state: 'hidden' });
      assert(await search.evaluate(node => node.matches(':focus-visible')), 'Search returns visible keyboard focus');

      // From 600px the search tops the rail and the theme buttons end it: Tab passes the
      // destinations on the way.
      const onTheme = () => page.evaluate(() => !!document.activeElement?.closest('#theme-picker'));
      for (let step = 0; step < 8 && !await onTheme(); step++) await page.keyboard.press('Tab');
      assert(await onTheme(), `${width}px: Tab does not reach the theme button`);
      // Focusing Theme loads its definition and replaces the server-rendered button.
      // Wait until the upgraded button has its popup state and the page is usable.
      await page.waitForFunction(() => {
        const picker = document.querySelector('#theme-picker');
        return customElements.get('m-icon-button') && !picker?.closest('[inert]')
          && picker?.shadowRoot?.querySelector('button[aria-haspopup="menu"]')?.getClientRects().length;
      });
      assert(await onTheme(), `${width}px the upgraded theme button keeps keyboard focus`);
      await checkTargets(theme, `${width}px upgraded theme trigger`);
      await page.keyboard.press('Enter');
      const menu = page.locator('.header__themes m-menu [part~="menu"]');
      await checkTargets(menu.getByRole('menuitem'), `${width}px theme options`);
      await page.keyboard.press('Escape');
      await menu.waitFor({ state: 'hidden' });
      assert(await theme.evaluate(node => node.matches(':focus-visible')), 'Theme menu returns visible focus');
      await page.keyboard.press('Shift+Tab');
      assert(await page.evaluate(() => document.activeElement !== document.body && !document.activeElement?.closest('#theme-picker')), 'Shift+Tab moves back from the theme button');
      await search.focus();

      await search.press('Enter');
      await query.fill('dialog');
      await answered();
      // The results are the search's own options, not links: the page opened is the site index's.
      const answer = await (await page.request.get(new URL('/api/search?q=dialog', base).href)).json() as { results: { url: string }[] };
      const resultHref = answer.results[1]?.url;
      assert(resultHref);
      await edge(page, results.nth(1), 'touch');
      await arrived(resultHref);

      await checkTargets(nav.getByRole('link'), `${width}px primary destinations`);
      await edge(page, nav.getByRole('link', { name: 'Components', exact: true }), 'touch', 'right');
      // The section button can look ready before the catalog's navigation is initialized.
      await arrived('components/');
      // The section button is material's icon button, defined lazily after the page arrives: its upgrade rebuilds
      // the inner button, so one measured before it is detached under the check (0×0). As for the theme button.
      await page.waitForFunction(() => document.querySelector('#site-section-open')?.matches(':defined'));
      const componentList = page.getByRole('navigation', { name: 'Component list', exact: true });
      // On a touchscreen the section list opens from the navigation button at every width.
      const sectionOpener = page.getByRole('button', { name: width < 600 ? 'Open section navigation' : 'Expand navigation', exact: true });
      await checkTargets(sectionOpener, `${width}px section navigation button`);
      await edge(page, sectionOpener, 'touch');
      await componentList.waitFor();
      assert.equal(await page.locator('#site-nav-dialog m-drawer.site-drawer').getAttribute('dense') !== null, width >= 600,
        `${width}px section drawer uses the expected density`);
      await checkTargets(componentList.getByRole('button'), `${width}px component family disclosures`);
      // Tap the side edge: a dense drawer's 36dp rows can overlap vertically with the next target.
      // The sections start closed on the overview, which none holds (the owner, 2026-12-04): a tap opens one, the
      // next closes it, a third opens it again for the rows below.
      const buttonsFamily = componentList.getByRole('button', { name: 'Buttons', exact: true });
      assert.equal(await buttonsFamily.getAttribute('aria-expanded'), 'false', `${width}px sections start closed`);
      for (const expanded of ['true', 'false', 'true']) {
        await edge(page, buttonsFamily, 'touch', 'left');
        assert.equal(await buttonsFamily.getAttribute('aria-expanded'), expanded, `${width}px a tap at the edge toggles the section`);
      }
      const buttonLink = componentList.getByRole('link', { name: 'Buttons', exact: true });
      await checkTargets(componentList.getByRole('link'), `${width}px component list rows`);
      await edge(page, buttonLink, 'touch', 'left');
      await arrived('components/button/');
      // The list opens the Overview; the controls are on the Playground tab.
      await goto('/components/button/playground/');
      await checkVisualControlSizes(page);

      const frameworks = page.getByRole('grid', { name: 'Framework', exact: true });
      const factory = frameworks.getByRole('gridcell', { name: 'Factory', exact: true });
      const web = frameworks.getByRole('gridcell', { name: 'Web Components', exact: true });
      await checkTargets(frameworks.locator('button[part~="action"]'), `${width}px framework actions`);
      await web.click();
      await edge(page, factory.locator('button[part~="action"]'), 'touch');
      assert.equal(await factory.getAttribute('aria-selected'), 'true', 'The chip edge selects Factory');
      await factory.press('ArrowRight');
      assert(await web.evaluate(node => (node.getRootNode() as ShadowRoot).activeElement === node), 'ArrowRight moves between chips');
      await web.press('Space');
      await page.waitForFunction(() => String((document.querySelector('m-chips.framework-chips') as HTMLElement & { value?: string })?.value) === 'html');

      // The tab pair was replaced by one Code toggle: retain hit-size and keyboard checks.
      const codeToggle = page.locator('.preview-heading').getByRole('button', { name: 'Code', exact: true });
      await checkTargets(codeToggle, `${width}px Code toggle`);
      await codeToggle.press('Enter');
      await page.getByRole('region', { name: 'Code', exact: true }).waitFor();
      assert.equal(await codeToggle.getAttribute('aria-pressed'), 'true', 'Enter opens code');
      await checkTargets(page.getByRole('button', { name: 'Copy code', exact: true }), `${width}px copy control`);
      await codeToggle.press('Space');
      await page.getByRole('region', { name: 'Preview', exact: true }).waitFor();
      assert.equal(await codeToggle.getAttribute('aria-pressed'), 'false', 'Space returns to preview');

      const config = page.locator('#configuration');
      const text = config.getByRole('textbox', { name: 'Text', exact: true });
      await checkTargets(text, `${width}px text input`);
      await edge(page, text, 'touch');
      assert(await text.evaluate(node => (node.getRootNode() as ShadowRoot).activeElement === node), 'The text field hit outset focuses the input');
      const scenario = config.getByRole('combobox', { name: 'Scenario', exact: true });
      await checkTargets(scenario, `${width}px scenario control`);
      await edge(page, scenario, 'touch');
      await checkTargets(page.getByRole('listbox').getByRole('option'), `${width}px configuration options`);
      await page.keyboard.press('Escape');
      await page.getByRole('listbox').waitFor({ state: 'hidden' });
      assert(await scenario.evaluate(node => node.matches(':focus-visible')), 'Select returns visible focus');

      const size = config.locator('m-button-group[data-group-for="size"]');
      await checkTargets(size.getByRole('button'), `${width}px connected group buttons`);
      const medium = size.getByRole('button', { name: 'M', exact: true });
      await edge(page, medium, 'pointer');
      await panel.waitForValue(page, 'size', 'm');
      await medium.press('ArrowRight');
      await panel.waitForValue(page, 'size', 'l');
      const large = size.getByRole('button', { name: 'L', exact: true });
      await page.keyboard.press('Tab');
      assert(await page.evaluate(() => !!document.activeElement?.closest('#configuration') && !document.activeElement?.matches('m-button-group[data-group-for="size"]')),
        'Tab leaves the connected group for the next configuration control');
      await page.keyboard.press('Shift+Tab');
      assert(await large.evaluate(node => (node.getRootNode() as ShadowRoot).activeElement === node), 'Shift+Tab returns to the selected segment');
      await page.screenshot({ path: `${captures}/configuration-${width}.png`, animations: 'disabled' });
      const toggle = config.locator('m-switch[name="toggle"] input[part~="input"]');
      await checkTargets(toggle, `${width}px switch label`);
      await edge(page, toggle, 'touch', 'top');
      await panel.waitForSwitch(page, 'toggle', true);

      await goto('/components/slider/playground/');
      const slider = page.locator('#configuration m-slider:not([disabled])').first();
      const trackTarget = slider.locator('[part~="container"]');
      await checkTargets(trackTarget, `${width}px slider pointer area`);
      const handle = slider.getByRole('slider').first();
      const before = await handle.getAttribute('aria-valuenow');
      await edge(page, trackTarget, 'touch', 'top-right');
      assert.notEqual(await handle.getAttribute('aria-valuenow'), before, 'An edge tap changes the slider value');
      const after = Number(await handle.getAttribute('aria-valuenow'));
      await handle.press('ArrowLeft');
      assert(Number(await handle.getAttribute('aria-valuenow')) < after, 'ArrowLeft decreases the slider value');
      await checkPickers(page, base, width, captures);

      await goto('/develop/frameworks/');
      await page.getByRole('button', { name: width < 600 ? 'Open section navigation' : 'Expand navigation', exact: true }).click();
      const docsList = page.getByRole('navigation', { name: 'Develop links', exact: true });
      await docsList.waitFor();
      await checkTargets(docsList.locator('a[part~="item"]'), `${width}px documentation list links`);
      await page.keyboard.press('Escape');
      await docsList.waitFor({ state: 'hidden' });
      await goto('/styles/workbench/');
      const previewToggle = page.locator('#styles-preview-toggle');
      if (width < 840) {
        await checkTargets(previewToggle, `${width}px preview toggle`);
        await edge(page, previewToggle, 'touch');
      }
      const compare = page.locator('.styles-preview__compare');
      await checkTargets(compare, `${width}px Compare label`);
      await edge(page, compare, 'touch', 'right');
      assert(await compare.getByRole('checkbox').isChecked(), 'The edge of the Compare label toggles the field');
      await checkTargets(page.locator('#styles-preview .choice > span:visible'), `${width}px preview choices`);
      await goto('/styles/themes/');
      await checkTargets(page.locator('.theme-app__actions button'), `${width}px theme actions`);
      await checkTargets(page.locator('.theme-app__controls input:visible'), `${width}px theme fields`);
      await checkTargets(page.locator('.md3-scheme-tile'), `${width}px scheme copy tiles`);
      await goto('/styles/color-lab/');
      await page.locator('#colour-lab-stage[data-ready="true"]').waitFor();
      await checkTargets(page.locator('.lab-seed, .lab-sample, .lab-upload, #lab-contrast'), `${width}px Colour Lab controls`);
      const seed = page.locator('.lab-seed[data-seed="#0061a4"]');
      assert.equal(await seed.getAttribute('aria-pressed'), 'false');
      await edge(page, seed, 'touch', 'right');
      await seed.and(page.locator('[aria-pressed="true"]')).waitFor();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px Colour Lab overflows`);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }

  const staticContext = await browser.newContext({ javaScriptEnabled: false });
  try {
    const staticPage = await staticContext.newPage();
    for (const width of [360, 1440]) {
      await staticPage.setViewportSize({ width, height: 900 });
      await staticPage.goto(new URL('components/datepicker/playground/', base).href);
      // Without scripts a phone shows none of these (the theme buttons sit in the hidden rail
      // until a script moves them): check the size of whichever are shown.
      await checkTargets(staticPage.locator('#theme-picker button, #theme-toggle button, m-text-field[data-picker] button'),
        `${width}px server-rendered controls`, width < 600);
    }
  } finally {
    await staticContext.close();
  }
  console.log(`Input target checks passed at ${widths.join(', ')}px with touch, pointer and keyboard.`);
}
