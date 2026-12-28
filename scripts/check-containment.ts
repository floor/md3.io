import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { handleRequest } from '../server';
import { components, componentSlugs } from '../src/shared/components';
import { carouselPhotos } from '../src/shared/carousel-photos';
import * as panel from './panel-driver';

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const output = resolve(import.meta.dir, '../analysis/browser/check-containment');
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
// Each opener names one surface, independent of the catalog heading.
const openerNames = { dialog: 'Open dialog', 'bottom-sheet': 'Open bottom sheet', 'side-sheet': 'Open side sheet' } as const;
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  const frame = page.frameLocator('#preview');
  const open = (surface: keyof typeof openerNames) => frame.getByRole('button', { name: openerNames[surface], exact: true }).click();
  // The panel's controls, by name (scripts/panel-driver.ts). The material panel has no
  // Reset: the Scenario select's Default is the way back.
  const choose = (key: string, value: string) => panel.choose(page, key, value);
  const toggle = (key: string) => panel.toggle(page, key);
  const reset = () => panel.backToDefault(page);
  const valueIs = (key: string, expected: string) => panel.waitForValue(page, key, expected);
  // A change re-renders the stage: the element a read lands on may be the new one, a frame
  // before it is laid out. Polls, bounded, until the box has a width and a height; the
  // caller asserts, so one that never gets a box fails with its own message.
  const untilBox = async (read: () => Promise<{ width: number; height: number } | null>) => {
    let box = await read();
    for (let i = 0; i < 50 && (!box || box.width === 0 || box.height === 0); i++) {
      await new Promise(resolve => setTimeout(resolve, 100));
      box = await read();
    }
    return box;
  };
  for (const slug of componentSlugs.filter(slug => components[slug].group === 'Containment' && (!process.argv[2] || slug === process.argv[2]))) {
    console.log(`Checking ${slug}`);
    await page.goto(`${server.url}components/${slug}/playground/`);
    await frame.locator('#stage > *').first().waitFor();
    await page.screenshot({ path: `${output}/${slug}-desktop.png`, fullPage: true, animations: 'disabled' });
    assert(errors.length === 0, errors.join('\n'));
    if (slug === 'card') {
      await frame.getByRole('button', { name: 'Explore', exact: true }).click();
      await page.locator('#playground-status').filter({ hasText: 'Explore clicked' }).waitFor();
      assert(await frame.locator('img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0), 'Card artwork failed to load');
      await toggle('clickable');
      await frame.getByText('A little time outside').click();
      await page.locator('#playground-status').filter({ hasText: 'Card clicked' }).waitFor();
    } else if (slug === 'list') {
      for (const [lines, height] of [['1', 56], ['2', 72], ['3', 88]] as const) {
        await choose('lines', lines);
        await frame.locator(`.mtrl-list__item[data-lines="${lines}"]`).first().waitFor();
        assert(await frame.locator('.mtrl-list__item').first().evaluate(el => el.getBoundingClientRect().height) === height, `Wrong ${lines}-line height`);
      }
      for (const leading of ['none', 'icon', 'avatar', 'image', 'video']) {
        await choose('leading', leading);
        // The material select's change lands a beat after the pick: wait on the first
        // leading slot (waitFor refuses a locator that still matches several), then
        // check none is left.
        if (leading === 'none') {
          await frame.locator('.mtrl-list__leading').first().waitFor({ state: 'hidden' });
          assert(await frame.locator('.mtrl-list__leading:visible').count() === 0, 'A leading slot is still shown with Leading none');
        }
        else await frame.locator(`.mtrl-list__leading--${leading}`).first().waitFor();
      }
      await choose('leading', 'avatar');
      await toggle('overline');
      await frame.locator('.mtrl-list__overline').first().waitFor();
      await toggle('subheader');
      await frame.locator('.mtrl-list__subheader').waitFor();
      await choose('dividers', 'inset');
      await frame.locator('.mtrl-list__divider--inset').first().waitFor();
      await choose('trailing', 'control');
      await frame.getByRole('button', { name: 'Save Morning walk', exact: true }).click();
      await page.locator('#playground-status').filter({ hasText: 'Saved: Morning walk' }).waitFor();
      assert(await frame.getByRole('button', { name: 'Morning walk', exact: true }).getAttribute('aria-pressed') === 'true', 'Save changed selection');
      await toggle('third');
      assert(await panel.isOn(page, 'overline') && await panel.isOn(page, 'subheader'), 'Selecting a row cleared anatomy toggles');
      await page.waitForFunction(() => document.querySelector<HTMLInputElement>('#configuration [name="third"]')?.checked && !document.querySelector<HTMLInputElement>('#configuration [name="first"]')?.checked);
      await frame.locator('.mtrl-list__item--selected[data-id="3"]').waitFor();
      await frame.getByRole('button', { name: 'Read a chapter', exact: true }).click();
      await page.waitForFunction(() => document.querySelector<HTMLInputElement>('#configuration [name="second"]')?.checked && !document.querySelector<HTMLInputElement>('#configuration [name="first"]')?.checked);
      await choose('selection', 'multi');
      await frame.getByRole('button', { name: 'Try a new recipe', exact: true }).click();
      await page.waitForFunction(() => document.querySelector<HTMLInputElement>('#configuration [name="second"]')?.checked && document.querySelector<HTMLInputElement>('#configuration [name="third"]')?.checked);
      await choose('selection', 'none');
      await page.locator('#configuration [name="first"]:disabled').waitFor({ state: 'attached' });
      await frame.getByText('Morning walk', { exact: true }).click();
      assert(await frame.locator('[aria-pressed="true"]').count() === 0, 'Selection stayed active in non-selectable list');
      await choose('selection', 'single');
      await toggle('disableLast');
      await frame.locator('[data-id="3"] .mtrl-list__action:disabled').waitFor();
      await page.locator('.configuration-body').evaluate(el => { el.scrollTop = 0; });
      await page.screenshot({ path: `${output}/list-anatomy-desktop.png`, fullPage: true, animations: 'disabled' });
      await panel.chooseMode(page, 'dark');
      await frame.locator('html[data-theme-mode="dark"]').waitFor({ state: 'attached' });
      await page.screenshot({ path: `${output}/list-anatomy-dark.png`, fullPage: true, animations: 'disabled' });
      await panel.showCode(page, true);
      const configuredCode = await page.locator('#generated-code').textContent();
      assert(configuredCode?.includes('headline:') && configuredCode.includes('supportingText:') && configuredCode.includes('overline:') && configuredCode.includes('onListAction') && configuredCode.includes('kind: "divider"'), 'Code is missing configured list anatomy');
      await panel.showCode(page, false);
      // The Variant control: two values, standard by default; segmented reaches the config,
      // the rendered class and both code panels, while standard keeps it out of the code.
      // The Variant row is material's button group: its items are the values it offers.
      assert(await page.locator('#configuration m-button-group[data-group-for="variant"] m-button-group-item').count() === 2, 'The list Variant control does not offer two values');
      assert(await panel.valueOf(page, 'variant') === 'standard', 'The list does not start at the standard variant');
      await choose('variant', 'segmented');
      await frame.locator('.mtrl-list--segmented').waitFor();
      await panel.showCode(page, true);
      assert((await page.locator('#generated-code').textContent())?.includes('variant: "segmented"') === true, 'The list code misses variant: "segmented"');
      await panel.chooseFramework(page, 'html');
      assert((await page.locator('#generated-code').textContent())?.includes('variant="segmented"') === true, 'The list element snippet misses variant="segmented"');
      await panel.chooseFramework(page, 'vanilla');
      await panel.showCode(page, false);
      await choose('variant', 'standard');
      await frame.locator('.mtrl-list--standard').waitFor();
      await panel.showCode(page, true);
      const standardCode = await page.locator('#generated-code').textContent();
      assert(standardCode !== null && !standardCode.includes('variant:'), 'The standard list code carries a variant');
      await panel.chooseFramework(page, 'html');
      const standardElement = await page.locator('#generated-code').textContent();
      assert(standardElement !== null && !standardElement.includes('variant='), 'The standard list element snippet carries a variant');
      await panel.chooseFramework(page, 'vanilla');
      await panel.showCode(page, false);
    } else if (slug === 'carousel') {
      // The keyboard drives the carousel (the docs: Left and Right, Up and Down full
      // screen, Home and End to the ends); the Current slide control follows every
      // move. Keys land on the focal item: an item scrolled out of view takes none.
      const slide = (index: number) => frame.locator(`.mtrl-carousel__item[data-index="${index}"]`);
      await valueIs('initialSlide', '0');
      await slide(0).press('ArrowRight');
      await valueIs('initialSlide', '1');
      // Key the mounted slide by its collection index. End must reach the last photo
      // even when the window does not mount every item.
      const last = carouselPhotos('multi-browse').length - 1;
      await slide(1).press('End');
      await valueIs('initialSlide', String(last));
      await slide(last).press('Home');
      await valueIs('initialSlide', '0');
      await choose('variant', 'full-screen');
      await frame.locator('.mtrl-carousel--vertical').waitFor();
      await slide(0).press('ArrowDown');
      await valueIs('initialSlide', '1');
      await slide(1).press('ArrowDown');
      await valueIs('initialSlide', '2');
      // A variant change recreates the carousel: one stage, no stale carousel left.
      assert(await frame.locator('.mtrl-carousel').count() === 1, 'A stale carousel survived a variant change');
      await choose('variant', 'multi-browse');
      // Start on the retained slide in the new instance, once its variant is visible.
      await frame.locator('.mtrl-carousel--multi-browse .mtrl-carousel__item[data-index="2"]').press('ArrowRight');
      await valueIs('initialSlide', '3');
    } else if (slug === 'divider') {
      await choose('orientation', 'vertical');
      await frame.getByRole('separator').waitFor();
      await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('hr')?.getAttribute('aria-orientation') === 'vertical');

      const scene = frame.locator('.divider-scene');
      const divider = scene.getByRole('separator');
      const horizontalInsets = () => divider.evaluate(element => {
        const line = element.getBoundingClientRect();
        const row = element.parentElement!.getBoundingClientRect();
        return [Math.round(line.left - row.left), Math.round(row.right - line.right)].join(',');
      });

      await panel.chooseScenario(page, 'settings-sections');
      await scene.getByRole('list', { name: 'Network' }).getByText('Wi-Fi', { exact: true }).waitFor();
      await scene.getByRole('list', { name: 'Preferences' }).getByText('Notifications', { exact: true }).waitFor();
      assert(await horizontalInsets() === '0,0', 'The settings groups need a full-width divider');

      await panel.chooseScenario(page, 'inbox-messages');
      await scene.getByText('Ada Vale', { exact: true }).waitFor();
      await scene.getByText('Sam Holt', { exact: true }).waitFor();
      assert(await horizontalInsets() === '16,16', 'The inbox divider needs equal insets');
      await choose('orientation', 'vertical');
      await scene.locator('hr[aria-orientation="vertical"]').waitFor();
      const verticalLine = await untilBox(() => divider.boundingBox());
      assert(verticalLine && verticalLine.height > verticalLine.width, 'The inbox divider has no vertical length');

      await panel.chooseScenario(page, 'card-actions');
      await scene.getByText('Community workshop', { exact: true }).waitFor();
      assert(await horizontalInsets() === '0,0', 'The card actions need a full-width divider');
      await scene.getByRole('button', { name: 'Set reminder', exact: true }).click();
      await scene.getByRole('button', { name: 'Reminder set', exact: true }).waitFor();
      assert(await scene.getByRole('button', { name: 'Reminder set', exact: true }).isDisabled(), 'The reminder can be set twice');
    } else if (slug === 'dialog') {
      await open(slug);
      await frame.getByRole('dialog').or(frame.getByRole('alertdialog')).waitFor();
      await page.screenshot({ path: `${output}/dialog-open.png`, fullPage: true, animations: 'disabled' });
      // The centred dialog can start below the fold. Wheel over the visible preview,
      // as a person does: Playwright's automatic scroll does not cross this frame.
      const previewBounds = await page.locator('#preview').boundingBox();
      assert(previewBounds, 'Dialog preview is not visible');
      const visibleTop = Math.max(0, previewBounds.y);
      const visibleBottom = Math.min(page.viewportSize()!.height, previewBounds.y + previewBounds.height);
      assert(visibleBottom > visibleTop, 'Dialog preview is outside the viewport');
      await page.mouse.move(previewBounds.x + previewBounds.width / 2, (visibleTop + visibleBottom) / 2);
      const beforeWheel = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, 500);
      await page.waitForFunction(before => scrollY > before, beforeWheel);
      assert(await page.evaluate(() => scrollY) > beforeWheel, 'Wheel over the open dialog did not scroll the page');
      await frame.getByRole('button', { name: 'Save', exact: true }).click();
      await page.waitForFunction(() => !document.querySelector<HTMLInputElement>('#configuration [name="open"]')?.checked);
      await frame.getByRole('dialog').or(frame.getByRole('alertdialog')).waitFor({ state: 'hidden' });
      await open(slug);
      await frame.getByRole('dialog').or(frame.getByRole('alertdialog')).press('Escape');
      await frame.getByRole('dialog').or(frame.getByRole('alertdialog')).waitFor({ state: 'hidden' });
      // At a glance, a dialog over its app: nothing behind it can be reached, and it deletes as many photos as it names.
      await page.goto(`${server.url}components/dialog/`);
      const library = page.locator('[data-delete-app]');
      await library.scrollIntoViewIfNeeded();
      const ask = library.getByRole('dialog').or(library.getByRole('alertdialog')).first();
      await ask.waitFor();
      const before = await library.locator('[data-pick]').count(), named = Number((await ask.innerText()).match(/Delete (\d+) photos/)?.[1]);
      assert(await library.locator('m-scaffold').evaluate(node => (node as HTMLElement).inert), 'The app behind an open dialog can be reached');
      await ask.getByRole('button', { name: 'Delete', exact: true }).click();
      await page.waitForFunction(count => document.querySelectorAll('[data-delete-app] [data-pick]').length === count, before - named);
      assert(!await library.locator('m-scaffold').evaluate(node => (node as HTMLElement).inert), 'The app stays out of reach once its dialog has closed');
      await page.goto(`${server.url}components/dialog/playground/`);
      await frame.locator('#stage > *').first().waitFor();
    } else if (slug === 'bottom-sheet') {
      await open(slug);
      await valueIs('initialState', 'expanded');
      await frame.getByRole('dialog').or(frame.getByRole('alertdialog')).waitFor();
      await page.screenshot({ path: `${output}/bottom-sheet-open.png`, fullPage: true, animations: 'disabled' });
      await frame.getByRole('dialog').or(frame.getByRole('alertdialog')).press('Escape');
      await valueIs('initialState', 'hidden');
      await choose('initialState', 'partial');
      await frame.locator('.mtrl-bottom-sheet--partial').waitFor();
    } else if (slug === 'side-sheet') {
      await open(slug);
      await frame.getByRole('dialog').or(frame.getByRole('alertdialog')).waitFor();
      await page.screenshot({ path: `${output}/side-sheet-open.png`, fullPage: true, animations: 'disabled' });
      await frame.getByRole('button', { name: /Close/ }).click();
      await page.waitForFunction(() => !document.querySelector<HTMLInputElement>('#configuration [name="open"]')?.checked);
      await open(slug);
      await frame.getByRole('dialog').or(frame.getByRole('alertdialog')).press('Escape');
      await frame.getByRole('dialog').or(frame.getByRole('alertdialog')).waitFor({ state: 'hidden' });
    }
    await reset();
    for (const key of ['variant', 'size', 'orientation', 'position', 'mediaPosition']) {
      const control = components[slug].controls.find(control => control.key === key);
      for (const option of control?.options || []) {
        await choose(key, option);
        await frame.locator('#stage > *').first().waitFor();
        if (slug === 'divider') {
          await frame.getByRole('separator').waitFor();
          const bounds = await untilBox(() => frame.getByRole('separator').boundingBox());
          assert(bounds && bounds.width > 0 && bounds.height > 0, 'Divider has no visible length');
        }
        if (slug === 'dialog' && key === 'size') {
          await open(slug);
          const dialog = frame.getByRole('dialog').or(frame.getByRole('alertdialog'));
          await dialog.waitFor();
          await dialog.press('Escape');
          await dialog.waitFor({ state: 'hidden' });
        }
        if ((slug === 'bottom-sheet' || slug === 'side-sheet') && key === 'variant') {
          await open(slug);
          const sheet = frame.locator(`.mtrl-${slug}__container`);
          await sheet.waitFor();
          assert(await sheet.getAttribute('role') === (option === 'modal' ? 'dialog' : slug === 'bottom-sheet' ? 'region' : 'complementary'), 'Wrong sheet semantics');
          await page.screenshot({ path: `${output}/${slug}-${option}.png`, fullPage: true, animations: 'disabled' });
          await sheet.press('Escape');
          await page.waitForFunction(slug => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector(`.mtrl-${slug}`)?.getAttribute('aria-hidden') === 'true', slug);
        }
      }
    }
    await reset();
    await panel.showCode(page, true);
    await page.getByRole('button', { name: 'Copy code', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Code copied' }).waitFor();
    const source = await page.evaluate(() => navigator.clipboard.readText());
    assert(source.includes(components[slug].factory) && source === await page.locator('#generated-code').textContent(), `${slug}: copied code is stale`);
    assert(await page.locator('#generated-code .hljs-keyword').count() > 0, `${slug}: no syntax highlighting`);
    await panel.showCode(page, false);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await panel.checkPlaygroundScroll(page, slug, 'fit');
    await page.setViewportSize({ width: 1280, height: 640 });
    await panel.checkPlaygroundScroll(page, slug, 'page');
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${slug}: mobile page overflows horizontally`);
    if (slug === 'dialog' || slug === 'bottom-sheet' || slug === 'side-sheet') {
      await open(slug);
      await frame.getByRole('dialog').or(frame.getByRole('alertdialog')).waitFor();
    }
    await page.screenshot({ path: `${output}/${slug}-mobile.png`, fullPage: true, animations: 'disabled' });
    await reset();
    await page.setViewportSize({ width: 1440, height: 900 });
    assert(errors.length === 0, errors.join('\n'));
  }
  console.log('Containment browser checks passed.');
} finally {
  await browser.close();
  server.stop(true);
}
