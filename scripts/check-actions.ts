import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { handleRequest } from '../server';
import { components, componentCode, componentSlugs, initialComponentState } from '../src/shared/components';
import { isHiddenComponent } from '../src/shared/visibility';
import * as panel from './panel-driver';

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const output = resolve(import.meta.dir, '../analysis/browser/check-actions');
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
function assert(condition: unknown, message: string): asserts condition { if (!condition) throw new Error(message); }
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  const frame = page.frameLocator('#preview');
  // The panel's controls, by name, material or native (scripts/panel-driver.ts).
  const choose = (name: string, value: string) => panel.choose(page, name, value);
  const toggle = (name: string) => panel.toggle(page, name);
  // The FAB menu is checked on its own below: it has no variant or disabled control.
  for (const slug of componentSlugs.filter(value => value !== 'button' && value !== 'fab-menu' && components[value].group === 'Actions')) {
    await page.goto(`${server.url}components/${slug}/playground/`);
    await panel.openSettings(page);
    const root = frame.locator(`#stage > .mtrl-${slug}`);
    await root.waitFor();
    console.log(`Checking ${slug}`);
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1366, height: 768 }, { width: 1280, height: 640 }]) {
      await page.setViewportSize(viewport);
      await panel.checkPlaygroundScroll(page, slug, viewport.height === 900 ? 'fit' : 'page');
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ animations: 'disabled', path: `${output}/${slug}-desktop.png`, fullPage: true });
    // The keys the component has: the segmented button chooses a selection and a density instead.
    for (const key of ['variant', 'size'].filter(key => components[slug].controls.some(value => value.key === key))) {
      const control = components[slug].controls.find(value => value.key === key)!;
      for (const value of control.options!) {
        await choose(key, value);
        await page.waitForFunction(({ slug, key, value }) => {
          const element = document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('#stage > *');
          return element?.classList.contains(`mtrl-${slug}--${value}`) || element?.getAttribute(`data-${key}`) === value || (slug === 'fab' && key === 'size' && value === 'default' && !element?.className.match(/--(?:small|medium|large)/));
        }, { slug, key, value });
      }
    }
    await toggle('disabled');
    await page.waitForFunction(() => {
      const buttons = document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelectorAll<HTMLButtonElement>('#stage button');
      return buttons?.length && [...buttons].every(button => button.disabled);
    });
    await panel.showCode(page, true);
    await page.getByRole('button', { name: 'Copy code', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Code copied' }).waitFor();
    const source = await page.evaluate(() => navigator.clipboard.readText());
    assert(source.includes(components[slug].factory) && source.includes('disabled: true'), `${slug}: copied code does not reflect controls`);
    await panel.showCode(page, false);
    await panel.backToDefault(page);
    await root.waitFor();

    if (slug === 'icon-button') {
      await toggle('toggle');
      await frame.locator('button[aria-pressed]').waitFor();
      await frame.getByRole('button', { name: 'Add to favorites' }).click();
      await page.waitForFunction(() => document.querySelector<HTMLElement & { checked?: boolean }>('#configuration m-switch[name="selected"]')?.checked === true);
      assert(await panel.isOn(page, 'selected'), 'Icon selection did not synchronize');
      await panel.showCode(page, true);
      assert((await page.locator('#generated-code').textContent())?.includes('selected: true'), 'Code lost icon toggle state');
      await panel.showCode(page, false);
      assert(await frame.getByRole('button').getAttribute('aria-pressed') === 'true', 'Icon selection lost on view switch');
    } else if (slug === 'button-group') {
      await choose('kind', 'connected');
      await choose('selection', 'single');
      await frame.locator('[data-kind="connected"][data-selection="single"]').waitFor();
      // Bold and Italic start selected. Underline is the one a click can turn on.
      await frame.getByRole('button', { name: 'Underline', exact: true }).click();
      assert(await frame.getByRole('button', { name: 'Underline', exact: true }).getAttribute('aria-pressed') === 'true', 'Single selection did not select Underline');
      await frame.getByRole('button', { name: 'Bold', exact: true }).click();
      assert(await frame.getByRole('button', { name: 'Underline', exact: true }).getAttribute('aria-pressed') === 'false', 'Single selection did not clear Underline');
      // Changing the selection control rebuilds the group from its config, so Bold
      // and Italic are selected again. Multi keeps both, and a further click adds.
      await choose('selection', 'multi');
      await frame.locator('[data-selection="multi"]').waitFor();
      assert(await frame.locator('button[aria-pressed="true"]').count() === 2, 'Multi-selection failed');
      await frame.getByRole('button', { name: 'Underline', exact: true }).click();
      assert(await frame.locator('button[aria-pressed="true"]').count() === 3, 'Multi-selection did not keep the others');
      await choose('orientation', 'vertical');
      await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('.mtrl-button-group')?.getAttribute('data-orientation') === 'vertical');
      await choose('content', 'icons');
      assert(await frame.getByRole('button', { name: 'Bold', exact: true }).count() === 1, 'Icon-only group lost accessible name');

      const scene = frame.locator('.button-group-scene');
      await panel.chooseScenario(page, 'select-size');
      await scene.getByText('8oz · $3.50', { exact: true }).waitFor();
      await scene.getByRole('button', { name: '12oz', exact: true }).click();
      await scene.getByText('12oz · $4.25', { exact: true }).waitFor();
      await scene.getByRole('button', { name: 'Add to order', exact: true }).click();
      await scene.getByText('12oz oat latte added · $4.25', { exact: true }).waitFor();

      await panel.chooseScenario(page, 'price');
      const restaurants = scene.getByRole('list', { name: 'Matching restaurants' });
      await restaurants.getByText('Cedar Falafel', { exact: true }).waitFor();
      await restaurants.getByText('Juniper Kitchen', { exact: true }).waitFor();
      await restaurants.getByText('Otto House', { exact: true }).waitFor({ state: 'detached' });
      await scene.getByRole('button', { name: '$$$', exact: true }).click();
      await restaurants.getByText('Otto House', { exact: true }).waitFor();
      await scene.getByRole('button', { name: '$', exact: true }).click();
      await restaurants.getByText('Cedar Falafel', { exact: true }).waitFor({ state: 'detached' });
    } else if (slug === 'segmented-button') {
      // Single selection moves the one pressed segment; multi keeps the others pressed.
      const pressed = () => frame.locator('#stage button[aria-pressed="true"]').evaluateAll(buttons => buttons.map(button => button.textContent!.trim()));
      await frame.getByRole('button', { name: 'Month', exact: true }).click();
      await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('#stage button[aria-pressed="true"]')?.textContent?.trim() === 'Month');
      assert((await pressed()).join() === 'Month', 'Single selection kept more than one segment');
      await choose('selection', 'multi');
      await frame.getByRole('button', { name: 'Day', exact: true }).click();
      await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelectorAll('#stage button[aria-pressed="true"]').length === 2);
      assert((await pressed()).join() === 'Day,Week', 'Multi-selection did not keep the others');
    } else if (slug === 'split-button') {
      await frame.getByRole('button', { name: 'More save options' }).click();
      await frame.getByRole('menuitem', { name: 'Save a copy' }).waitFor();
      await page.screenshot({ animations: 'disabled', path: `${output}/split-button-menu.png`, fullPage: true });
      await frame.getByRole('menuitem', { name: 'Save a copy' }).click();
      await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('[aria-haspopup="menu"]')?.getAttribute('aria-expanded') === 'false');
      await frame.getByRole('button', { name: 'More save options' }).click();
      await panel.fill(page, 'text', 'Publish');
      await frame.getByRole('button', { name: 'Publish', exact: true }).waitFor();
      assert(await frame.locator('[role="menu"]:visible').count() === 0, 'Reconfiguration left an old menu open');

      const scene = frame.locator('.split-button-scene');
      await panel.chooseScenario(page, 'playback-speed');
      await scene.getByRole('button', { name: 'Play preview' }).click();
      await scene.getByText('Playing at 1×', { exact: true }).waitFor();
      await scene.getByRole('button', { name: '1.5x', exact: true }).click();
      await scene.getByText('Playing at 1.5×', { exact: true }).waitFor();
      await scene.getByRole('button', { name: 'Playback speeds' }).click();
      await frame.getByRole('menuitem', { name: '2x', exact: true }).click();
      await scene.getByText('Playing at 2×', { exact: true }).waitFor();
      await scene.getByRole('button', { name: 'Pause preview' }).click();
      await scene.getByText('Paused at 2×', { exact: true }).waitFor();

      await panel.chooseScenario(page, 'slideshow');
      await scene.getByRole('button', { name: 'Slideshow', exact: true }).click();
      await scene.getByText('Presenting slide 1 of 3 · Trail entrance', { exact: true }).waitFor();
      await scene.getByRole('button', { name: 'Next slide', exact: true }).click();
      await scene.getByText('Presenting slide 2 of 3 · Viewpoint', { exact: true }).waitFor();
      await scene.getByRole('button', { name: 'Slideshow options' }).click();
      await frame.getByRole('menuitem', { name: 'Open presenter view', exact: true }).click();
      await scene.getByText('Speaker note: introduce the viewpoint.', { exact: true }).waitFor();

      await panel.chooseScenario(page, 'enamel-mugs');
      await scene.getByRole('button', { name: 'Choose a color' }).click();
      await frame.getByRole('menuitem', { name: 'Forest', exact: true }).click();
      await scene.getByText('Forest · 12 fl oz', { exact: true }).waitFor();
      await scene.getByRole('button', { name: '$7.49', exact: true }).click();
      await scene.getByText('Forest · 1 in cart', { exact: true }).waitFor();
    } else {
      await choose('position', 'bottom-right');
      await page.waitForFunction(slug => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector(`#stage > .mtrl-${slug}`)?.classList.contains(`mtrl-${slug}--bottom-right`), slug);
      assert(await root.evaluate(element => getComputedStyle(element).position) === 'fixed', 'FAB is not floating inside preview');
      await toggle('lowered');
      await page.waitForFunction(slug => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector(`#stage > .mtrl-${slug}`)?.classList.contains(`mtrl-${slug}--lowered`), slug);
      if (slug === 'extended-fab') {
        await toggle('collapsed');
        await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('.mtrl-extended-fab')?.classList.contains('mtrl-extended-fab--collapsed'));
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await panel.backToDefault(page);
    await page.screenshot({ animations: 'disabled', path: `${output}/${slug}-mobile.png`, fullPage: true });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${slug}: mobile page overflows`);
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  // FAB menu: the list opens from the FAB, Escape closes it and gives focus back to the FAB,
  // and each item count the configuration offers renders that many items
  await page.goto(`${server.url}components/fab-menu/playground/`);
  await panel.openSettings(page);
  console.log('Checking fab-menu');
  const fabButton = frame.locator('#stage [aria-expanded]').first();
  await fabButton.waitFor();
  await choose('presentation', 'list');
  await fabButton.click();
  await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('#stage [aria-expanded="true"]'));
  const shown = frame.locator('#stage [role="menuitem"]');
  assert(await shown.count() === 3, `fab-menu: the list shows ${await shown.count()} items, not 3`);
  await page.waitForTimeout(600);
  const boxes = await shown.evaluateAll(items => items.map(item => { const r = item.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: Math.round(r.left), right: Math.round(r.right), height: r.height }; }));
  const fabEdge = await fabButton.evaluate(button => { const r = button.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right) }; });
  assert(boxes.every(box => box.height >= 48), `fab-menu: an item is shorter than its 56dp target: ${JSON.stringify(boxes)}`);
  assert(boxes.every(box => box.right === fabEdge.right) || boxes.every(box => box.left === fabEdge.left), `fab-menu: the items do not share the FAB's edge: ${JSON.stringify({ fabEdge, boxes })}`);
  assert(boxes.every((box, i) => i === 0 || box.top >= boxes[i - 1]!.bottom), `fab-menu: items overlap: ${JSON.stringify(boxes)}`);
  await page.screenshot({ animations: 'disabled', path: `${output}/fab-menu-open.png` });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('#stage [aria-expanded="false"]'));
  for (const count of ['2', '6']) {
    await choose('items', count);
    await page.waitForFunction(count => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelectorAll('#stage [role="menuitem"]').length === Number(count), count);
  }
  // Placement: three values, default none. none is absent from the config, the code
  // and the factory class; bottom-end is in all three, and on <m-fab-menu>.
  const placementControl = components['fab-menu'].controls.find(control => control.key === 'placement');
  assert(placementControl?.kind === 'select' && placementControl.label === 'Placement' && placementControl.initial === 'none' && placementControl.options?.join(',') === 'none,bottom-end,bottom-start', `fab-menu placement control: ${JSON.stringify(placementControl)}`);
  const noneState = initialComponentState('fab-menu');
  assert(components['fab-menu'].config(noneState).placement === undefined, 'fab-menu: none puts placement in the config');
  assert(!componentCode('fab-menu', noneState).includes('placement'), 'fab-menu: none mentions placement in the code');
  const placed = components['fab-menu'].config({ ...noneState, placement: 'bottom-end' });
  assert(placed.placement === 'bottom-end', `fab-menu: bottom-end config is ${placed.placement}`);
  assert(componentCode('fab-menu', { ...noneState, placement: 'bottom-end' }).includes('placement: "bottom-end"'), 'fab-menu: bottom-end is missing from the vanilla code');
  const menuRoot = () => frame.locator('#stage > .mtrl-fab-menu');
  assert(!(await menuRoot().getAttribute('class'))?.includes('mtrl-fab-menu--bottom'), 'fab-menu: the default render has a placement class');
  await choose('placement', 'bottom-end');
  await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('#stage > .mtrl-fab-menu')?.classList.contains('mtrl-fab-menu--bottom-end'));
  const codeText = async () => page.locator('#generated-code').innerText();
  await panel.showCode(page, true);
  await panel.chooseFramework(page, 'vanilla');
  assert((await codeText()).includes('placement: "bottom-end"'), 'fab-menu: the code panel omits placement: "bottom-end"');
  await panel.chooseFramework(page, 'html');
  assert((await codeText()).includes('placement="bottom-end"'), 'fab-menu: the element code omits placement="bottom-end"');
  await panel.chooseFramework(page, 'vanilla');
  await choose('placement', 'none');
  await page.waitForFunction(() => {
    const element = document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('#stage > .mtrl-fab-menu');
    return !!element && !element.className.includes('mtrl-fab-menu--bottom');
  });
  assert(!(await codeText()).includes('placement'), 'fab-menu: none puts placement back in the code panel');
  await panel.showCode(page, false);
  await page.goto(`${server.url}components/`);
  // The scaffold's card too, linking to its Core page (the owner, 2026-12-22).
  assert(await page.locator('.component-card').count() === componentSlugs.filter(slug => !isHiddenComponent(slug)).length + 1, 'Catalog is missing a component');
  await page.screenshot({ animations: 'disabled', path: `${output}/actions-catalog.png`, fullPage: true });
  assert(errors.length === 0, errors.join('\n'));
  console.log('All Actions browser checks passed.');
} finally {
  await browser.close();
  server.stop(true);
}
