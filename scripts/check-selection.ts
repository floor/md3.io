import { chromium } from 'playwright';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleRequest } from '../server';
import { scrollSettingsCardCode } from '../src/server/component-properties';
import { components, componentSlugs } from '../src/shared/components';
import * as panel from './panel-driver';

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const output = resolve(import.meta.dir, '../analysis/browser/check-selection');
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  const frame = page.frameLocator('#preview');
  const calendarFits = () => frame.getByRole('dialog').evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return bounds.top >= 0 && bounds.bottom <= innerHeight && bounds.left >= 0 && bounds.right <= innerWidth;
  });
  // The panel's controls, by name (scripts/panel-driver.ts). The material panel has no
  // Reset: the Scenario select's Default is the way back.
  const choose = (key: string, value: string) => panel.choose(page, key, value);
  const toggle = (key: string) => panel.toggle(page, key);
  const reset = () => panel.backToDefault(page);
  const valueIs = (key: string, expected: string) => panel.waitForValue(page, key, expected);
  for (const slug of componentSlugs.filter(slug => components[slug].group === 'Selection & input' && slug !== 'checkbox' && (!process.argv[2] || slug === process.argv[2]))) {
    console.log(`Checking ${slug}`);
    await page.goto(`${server.url}components/${slug}/playground/`);
    await panel.openSettings(page);
    await frame.locator('#stage > *').first().waitFor();
    assert(errors.length === 0, errors.join('\n'));
    await page.screenshot({ path: `${output}/${slug}-desktop.png`, fullPage: true, animations: 'disabled' });

    if (slug === 'switch') {
      await frame.getByRole('switch').click();
      await panel.waitForSwitch(page, 'checked', false);
      await frame.getByRole('switch').press('Space');
      await panel.waitForSwitch(page, 'checked', true);
    } else if (slug === 'radios') {
      await frame.getByText('Express', { exact: true }).click();
      await valueIs('value', 'express');
      await toggle('disableExpress');
      await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector<HTMLInputElement>('input[value="express"]')?.disabled);
      await valueIs('value', 'standard');
    } else if (slug === 'chips') {
      await frame.getByText('Music', { exact: true }).click();
      await page.waitForFunction(() => /\{\s*value:\s*"music"[^}]*selected:\s*true/.test(document.querySelector('#generated-code')?.textContent ?? ''));
      await toggle('multiSelect');
      await frame.getByText('Food', { exact: true }).click();
      await page.waitForFunction(() => /\{\s*value:\s*"food"[^}]*selected:\s*true/.test(document.querySelector('#generated-code')?.textContent ?? '') && !/\{\s*value:\s*"hiking"[^}]*selected:\s*true/.test(document.querySelector('#generated-code')?.textContent ?? ''));

      const scene = frame.locator('.chips-scene');
      await panel.chooseScenario(page, 'email-recipients');
      const recipients = scene.getByRole('grid', { name: 'To', exact: true });
      await recipients.getByText('Ziad Aouad', { exact: true }).waitFor();
      assert(await scene.getByText('To', { exact: true }).count() === 1, 'The recipient field shows more than one To label');
      assert(await scene.getByRole('textbox', { name: 'To', exact: true }).count() === 0, 'An empty textbox duplicates the recipient field');
      await recipients.getByRole('button', { name: 'Remove Ziad Aouad', exact: true }).click();
      await scene.getByText('Ziad Aouad', { exact: true }).waitFor({ state: 'detached' });
      await page.getByRole('status').filter({ hasText: 'Removed: Ziad Aouad' }).waitFor();

      await panel.chooseScenario(page, 'experience-actions');
      await scene.getByText('Juniper Kitchen', { exact: true }).waitFor();
      await scene.getByText('Add photos', { exact: true }).click();
      await page.getByRole('status').filter({ hasText: 'Add photos' }).waitFor();

      await panel.chooseScenario(page, 'quick-replies');
      await scene.getByText('Maya Patel', { exact: true }).waitFor();
      await scene.getByText('Looks good to me', { exact: true }).click();
      await scene.getByText('You: Looks good to me', { exact: true }).waitFor();

      await panel.chooseScenario(page, 'catalog-filters');
      const applyFilters = scene.getByRole('button', { name: 'Apply filters', exact: true });
      await applyFilters.click();
      await scene.getByText('Showing: Tops', { exact: true }).waitFor();
      await scene.getByText('Shoes', { exact: true }).click();
      await applyFilters.click();
      await scene.getByText('Showing: Tops, Shoes', { exact: true }).waitFor();
      await reset();
      await scene.waitFor({ state: 'detached' });
    } else if (slug === 'slider') {
      // Step 10 by default.
      await frame.getByRole('slider').first().press('ArrowRight');
      await valueIs('value', '50');
      await choose('configuration', 'range');
      await frame.getByRole('slider').nth(1).waitFor();
      await frame.getByRole('slider').nth(1).press('ArrowLeft');
      await valueIs('secondValue', '70');
    } else if (slug === 'text-field') {
      await frame.getByRole('textbox').fill('Ada Lovelace');
      await valueIs('value', 'Ada Lovelace');
      const input = await frame.getByRole('textbox').elementHandle();
      await panel.chooseTheme(page, 'Blue');
      assert(await input!.evaluate(element => element.isConnected), 'Changing the theme recreated the text input');
      await toggle('readonly');
      await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector<HTMLInputElement>('input')?.readOnly);
    } else if (slug === 'select') {
      await frame.locator('.mtrl-select').click();
      await frame.getByText('Cherry', { exact: true }).click();
      await valueIs('value', 'cherry');
      await frame.locator('.mtrl-select').click();
      await choose('variant', 'filled');
      await frame.locator('[role="menu"]:visible, [role="listbox"]:visible').waitFor({ state: 'hidden' });
    } else if (slug === 'search') {
      await frame.locator('input').fill('Paris');
      await valueIs('value', 'Paris');
      await valueIs('initialState', 'view');
      await frame.getByText('Paris', { exact: true }).click();
      await valueIs('value', 'Paris');
    } else if (slug === 'datepicker') {
      await frame.locator('[data-action="open"]').click();
      await frame.getByRole('dialog').waitFor();
      assert(await calendarFits(), 'Docked calendar extends outside the preview');
      await page.screenshot({ path: `${output}/datepicker-open.png`, fullPage: true, animations: 'disabled' });
      await frame.locator('[data-date="2026-09-22"]').click();
      await valueIs('value', '2026-09-22');
      await choose('variant', 'modal');
      await frame.locator('input').click();
      await frame.getByRole('dialog').waitFor();
      assert(await calendarFits(), 'Modal calendar extends outside the preview');
      await frame.locator('[data-date="2026-09-23"]').click();
      await valueIs('value', '2026-09-22');
      await frame.getByRole('button', { name: 'Cancel', exact: true }).click();
      await valueIs('value', '2026-09-22');
      await choose('variant', 'modal-input');
      await frame.locator('[data-action="open"]').click();
      await frame.locator('[data-entry="start"]').fill('02/30/2026');
      assert(await frame.getByRole('button', { name: 'OK', exact: true }).isDisabled(), 'Invalid date could be confirmed');
      await frame.locator('[data-entry="start"]').fill('09/24/2026');
      await page.screenshot({ path: `${output}/datepicker-input.png`, fullPage: true, animations: 'disabled' });
      await frame.getByRole('button', { name: 'OK', exact: true }).click();
      await valueIs('value', '2026-09-24');
      await frame.getByRole('dialog').waitFor({ state: 'hidden' });
      await reset();
      assert(await frame.getByRole('dialog').isVisible() === false, 'Reconfiguring date picker left a calendar open');
      await frame.getByRole('textbox').fill('');
      await frame.getByRole('textbox').press('Tab');
      await valueIs('value', '');
    } else if (slug === 'timepicker') {
      await choose('type', 'input');
      await choose('format', '24h');
      await frame.getByRole('button', { name: /Choose time/ }).click();
      await page.screenshot({ path: `${output}/timepicker-open.png`, fullPage: true, animations: 'disabled' });
      await frame.getByRole('spinbutton', { name: 'Hour', exact: true }).fill('14');
      await frame.getByRole('spinbutton', { name: 'Hour', exact: true }).press('Tab');
      await frame.getByRole('button', { name: 'OK', exact: true }).click();
      // The panel's Time is material's text field (type time); its host carries the value.
      await page.waitForFunction(() => String((document.querySelector('#configuration [name="value"]') as HTMLElement & { value?: unknown } | null)?.value ?? '').startsWith('14:'));
      await frame.getByRole('button', { name: /Choose time/ }).click();
      await reset();
      assert(await frame.locator('.mtrl-time-picker__modal:visible').count() === 0, 'Reconfiguring time picker left a dialog open');
    }

    await reset();
    const optionKeys = slug === 'slider' ? ['configuration', 'variant', 'size'] : ['variant', 'size', 'type', 'format', 'viewMode'];
    for (const key of optionKeys) {
      const control = components[slug].controls.find(control => control.key === key);
      if (!control?.options) continue;
      for (const option of control.options) {
        await choose(key, option);
        await frame.locator('#stage > *').first().waitFor();
        assert(!(await page.locator('#playground-status').textContent())?.includes('could not load'), `${slug}: ${key}=${option} failed`);
        if (slug === 'slider' && key === 'variant' && option === 'baseline') {
          const size = page.locator('#configuration m-button-group[data-group-for="size"]').getByRole('button', { name: 'XS', exact: true });
          await size.and(page.locator(':disabled')).waitFor();
        }
      }
      if (slug === 'slider' && key === 'variant') await choose('variant', 'expressive');
    }
    await reset();
    if (components[slug].controls.some(control => control.key === 'disabled')) {
      await toggle('disabled');
      await page.waitForFunction(() => {
        const doc = document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument;
        return !!doc?.querySelector(':disabled, [aria-disabled="true"], [class*="--disabled"]');
      });
    }
    await panel.showCode(page, true);
    await page.getByRole('button', { name: 'Copy code', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Code copied' }).waitFor();
    const source = await page.evaluate(() => navigator.clipboard.readText());
    assert(source.includes(components[slug].factory) && source === await page.locator('#generated-code').textContent(), `${slug}: code copy is stale`);
    assert(await page.locator('#generated-code .hljs-keyword').count() > 0, `${slug}: no syntax highlighting`);
    await panel.showCode(page, false);
    await reset();
    await page.setViewportSize({ width: 1440, height: 1080 });
    await panel.checkPlaygroundScroll(page, slug, 'fit');
    await page.setViewportSize({ width: 1280, height: 640 });
    await panel.checkPlaygroundScroll(page, slug, 'page');
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${slug}: mobile page overflows horizontally`);
    await page.screenshot({ path: `${output}/${slug}-mobile.png`, fullPage: true, animations: 'disabled' });
    if (slug === 'datepicker') {
      await frame.locator('[data-action="open"]').click();
      await frame.getByRole('dialog').waitFor();
      assert(await calendarFits(), 'Mobile calendar extends outside the preview');
      await page.screenshot({ path: `${output}/datepicker-mobile-open.png`, fullPage: true, animations: 'disabled' });
    }
    if (slug === 'timepicker') {
      await frame.getByRole('button', { name: /Choose time/ }).click();
      await frame.locator('.mtrl-time-picker__dialog').waitFor();
      assert(await frame.locator('.mtrl-time-picker__dialog').evaluate(element => {
        const bounds = element.getBoundingClientRect();
        return bounds.top >= 0 && bounds.bottom <= innerHeight && bounds.left >= 0 && bounds.right <= innerWidth;
      }), 'Mobile clock dialog extends outside the preview');
      await page.screenshot({ path: `${output}/timepicker-mobile-open.png`, fullPage: true, animations: 'disabled' });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    assert(errors.length === 0, errors.join('\n'));
  }
  // The playground heading is shared by every component: at 1024 px every toolbar control
  // stays inside it, and choosing Dark does not scroll the preview panel sideways (#11).
  // The text field is the playground here, and the phone keeps the same toolbar.
  const headingFits = async (where: string) => {
    const heading = await page.locator('.preview-heading').boundingBox();
    assert(heading, `${where}: the playground heading is not visible`);
    // Code and Settings are the heading's actions; keep both inside the toolbar
    // after the view tabs and status dot were retired.
    for (const selector of ['#code-toggle', '#settings-toggle']) {
      const box = await page.locator(`.preview-heading ${selector}`).boundingBox();
      assert(box && box.x >= heading.x - 0.5 && box.y >= heading.y - 0.5 && box.x + box.width <= heading.x + heading.width + 0.5 && box.y + box.height <= heading.y + heading.height + 0.5,
        `${where}: the toolbar control ${selector} at ${JSON.stringify(box)} is not inside the heading ${JSON.stringify(heading)}`);
    }
  };
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto(`${server.url}components/text-field/playground/`);
  await panel.openSettings(page);
  await page.getByRole('status').filter({ hasText: 'Ready to try' }).waitFor();
  await headingFits('text-field/1024');
  await panel.chooseMode(page, 'dark');
  await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.documentElement.dataset.themeMode === 'dark');
  assert(await page.evaluate(() => document.querySelector<HTMLElement>('.preview-panel')!.scrollLeft) === 0, 'text-field/1024: choosing Dark scrolled the preview panel sideways');
  await page.setViewportSize({ width: 390, height: 844 });
  await headingFits('text-field/390');
  await page.setViewportSize({ width: 1440, height: 900 });

  // The scroll-fields settings-card copyable snippet bundles cleanly and runs in Chromium
  // without errors, updating the row readout and day count when the month changes.
  if (!process.argv[2] || process.argv[2] === 'scroll-fields') {
    const scratch = mkdtempSync(join(tmpdir(), 'settings-card-snippet-'));
    const entry = join(scratch, 'entry.ts');
    const resolved = scrollSettingsCardCode()
      .replace(/(from\s*)'([^']+)'/g, (_, from: string, specifier: string) =>
        `${from}'${fileURLToPath(import.meta.resolve(specifier))}'`)
      .replace(/^import '([^']+)';/gm, (_, specifier: string) =>
        `import '${fileURLToPath(import.meta.resolve(specifier))}';`);
    writeFileSync(entry, resolved);
    const build = await Bun.build({ entrypoints: [entry], target: 'browser', minify: true });
    assert(build.success, `settings-card snippet build failed: ${build.logs.join('\n')}`);
    const scriptText = await build.outputs.find(artifact => artifact.path.endsWith('.js'))!.text();
    const snippetHtml = '<!doctype html><meta charset="utf-8"><title>snippet</title>';
    const snippetServer = Bun.serve({
      port: 0,
      hostname: '127.0.0.1',
      fetch: request => new URL(request.url).pathname === '/snippet.js'
        ? new Response(scriptText, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } })
        : new Response(snippetHtml, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
    });
    const snippetPage = await context.newPage();
    const snippetErrors: string[] = [];
    snippetPage.on('pageerror', error => snippetErrors.push(error.message));
    snippetPage.on('response', response => { if (response.status() >= 400) snippetErrors.push(`${response.status()} ${response.url()}`); });
    try {
      await snippetPage.goto(snippetServer.url.href);
      await snippetPage.addScriptTag({ url: `${snippetServer.url.href}snippet.js`, type: 'module' });
      await snippetPage.waitForSelector('.mtrl-card m-list-item', { state: 'attached' });
      await snippetPage.waitForFunction(() => document.querySelectorAll('.mtrl-scroll-field [role="spinbutton"]').length === 3);
      const initial = await snippetPage.locator('.mtrl-card m-list-item').getAttribute('trailing-text');
      assert(initial === 'Oct 21, 2025', `settings-card snippet initial readout was ${JSON.stringify(initial)}`);
      const monthSpin = snippetPage.locator('.mtrl-scroll-field [role="spinbutton"]').nth(1);
      await monthSpin.focus();
      for (let step = 0; step < 8; step++) await snippetPage.keyboard.press('ArrowUp');
      await snippetPage.waitForFunction(() => document.querySelector('.mtrl-card m-list-item')?.getAttribute('trailing-text') === 'Feb 21, 2025');
      const dayMax = await snippetPage.locator('.mtrl-scroll-field [role="spinbutton"]').first().getAttribute('aria-valuemax');
      assert(dayMax === '28', `settings-card snippet February had ${dayMax} days, not 28`);
      assert(snippetErrors.length === 0, `settings-card snippet errored: ${snippetErrors.join('; ')}`);
    } finally {
      await snippetPage.close();
      snippetServer.stop(true);
    }
  }

  console.log('Selection & input browser checks passed.');
} finally {
  await browser.close();
  server.stop(true);
}
