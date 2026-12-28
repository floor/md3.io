import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { handleRequest } from '../server';
import { components, componentSlugs } from '../src/shared/components';
import * as panel from './panel-driver';

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const output = resolve(import.meta.dir, '../analysis/browser/check-communication');
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  const frame = page.frameLocator('#preview');
  // The panel's controls, by name (scripts/panel-driver.ts). The material panel has no
  // Reset: the Scenario select's Default is the way back.
  const choose = (key: string, value: string) => panel.choose(page, key, value);
  const toggle = (key: string) => panel.toggle(page, key);
  const range = (key: string, value: string) => panel.slide(page, key, value);
  const checked = (key: string, expected: boolean) => panel.waitForSwitch(page, key, expected);
  const reset = () => panel.backToDefault(page);
  const canvasPainted = async () => {
    await page.waitForFunction(() => {
      const canvas = document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('canvas');
      return canvas && canvas.width > 0 && canvas.height > 0 && canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) => index % 4 === 3 && value > 0);
    });
  };
  for (const slug of componentSlugs.filter(slug => components[slug].group === 'Communication' && (!process.argv[2] || slug === process.argv[2]))) {
    console.log(`Checking ${slug}`);
    await page.goto(`${server.url}components/${slug}/playground/`);
    await frame.locator('#stage > *').first().waitFor();
    if (slug === 'badge') {
      await frame.getByRole('status').filter({ hasText: '8' }).waitFor();
      await panel.fill(page, 'label', '125');
      await frame.getByRole('status').filter({ hasText: '99+' }).waitFor();
      await choose('variant', 'small');
      await frame.locator('.mtrl-badge--small').waitFor();
      assert(await frame.locator('.mtrl-badge').textContent() === '', 'Small badge must be a dot');
      assert(await panel.isDisabled(page, 'max'), 'Dot badge count controls should be inactive');
      await choose('variant', 'large');
      await frame.getByRole('status').filter({ hasText: '99+' }).waitFor();
      await toggle('visible');
      await frame.locator('.mtrl-badge--invisible').waitFor({ state: 'attached' });
      await reset();
      await frame.getByRole('button', { name: 'Inbox' }).click();
      await page.locator('#playground-status').filter({ hasText: 'Inbox clicked' }).waitFor();

      const badgeScenario = (id: string) => page.goto(`${server.url}components/badge/playground/?scenario=${id}`);
      await badgeScenario('packed-inbox');
      const folders = frame.getByRole('navigation', { name: 'Mail folders' });
      const inbox = folders.getByRole('button', { name: 'Inbox', exact: true });
      const count = folders.getByRole('status').filter({ hasText: /^999\+$/ });
      await count.waitFor();
      assert(await inbox.getAttribute('aria-describedby') === await count.getAttribute('id'), 'The mail badge must describe the Inbox destination');
      await folders.getByRole('button', { name: 'Sent', exact: true }).click();
      await frame.getByRole('heading', { name: 'Sent', exact: true }).waitFor();
      await count.waitFor();

      await badgeScenario('ten-unread');
      const chats = frame.getByRole('list', { name: 'Conversations' });
      const conversation = chats.getByRole('listitem').filter({ hasText: 'Studio group' });
      await conversation.getByRole('status').filter({ hasText: /^10$/ }).waitFor();
      await conversation.getByRole('button', { name: 'Studio group' }).click();
      await page.getByRole('status').filter({ hasText: 'Selected Studio group' }).waitFor();

      await badgeScenario('new-mail');
      const bell = frame.getByRole('button', { name: 'Notifications', exact: true });
      const dot = frame.getByRole('status', { name: 'New notification' });
      await dot.waitFor();
      assert(await dot.textContent() === '', 'The app bar badge must show a dot without text');
      assert(await bell.getAttribute('aria-describedby') === await dot.getAttribute('id'), 'The dot must describe the app bar bell');
      const notifications = frame.getByRole('list', { name: 'Notifications' });
      await notifications.waitFor({ state: 'hidden' });
      await bell.press('Enter');
      await notifications.getByText('Design review').waitFor();
      await bell.press('Enter');
      await notifications.waitFor({ state: 'hidden' });
    } else if (slug === 'progress') {
      await canvasPainted();
      await range('value', '80');
      await frame.locator('[role="progressbar"][aria-valuenow="80"]').waitFor();
      await toggle('showLabel');
      await frame.getByText('80%', { exact: true }).waitFor();
      await toggle('indeterminate');
      await frame.locator('[role="progressbar"]:not([aria-valuenow])').waitFor();
      assert(await panel.isDisabled(page, 'value'), 'Indeterminate value should be inactive');
      await toggle('disabled');
      await frame.locator('[role="progressbar"][aria-disabled="true"]').waitFor();
      await reset();
    } else if (slug === 'loading-indicator') {
      await canvasPainted();
      await toggle('contained');
      await frame.locator('.mtrl-loading-indicator--contained').waitFor();
      await toggle('indeterminate');
      await range('value', '75');
      await frame.locator('[role="progressbar"][aria-valuenow="75"]').waitFor();
      await range('size', '120');
      await page.waitForFunction(() => Math.round(document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('canvas')?.getBoundingClientRect().width || 0) === 120);
      await canvasPainted();
      await reset();
    } else if (slug === 'snackbar') {
      await panel.fill(page, 'message', '');
      await frame.getByRole('button', { name: 'Show snackbar' }).click();
      await frame.getByText('Your changes have been saved.', { exact: true }).waitFor();
      await checked('visible', true);
      await frame.getByRole('button', { name: 'Undo', exact: true }).click();
      await checked('visible', false);
      await page.locator('#playground-status').filter({ hasText: 'Snackbar closed: action' }).waitFor();
      await frame.getByRole('button', { name: 'Show snackbar' }).click();
      await frame.getByRole('button', { name: 'Dismiss', exact: true }).click();
      await page.locator('#playground-status').filter({ hasText: 'Snackbar closed: close-button' }).waitFor();
      await choose('duration', 'short');
      await frame.getByRole('button', { name: 'Show snackbar' }).click();
      await checked('visible', true);
      await page.locator('#playground-status').filter({ hasText: 'Snackbar closed: timeout' }).waitFor();
      await reset();
      await frame.getByRole('button', { name: 'Show snackbar' }).click();
      await checked('visible', true);
      await reset();
      await frame.locator('.mtrl-snackbar').waitFor({ state: 'detached' });
      await frame.getByRole('button', { name: 'Show snackbar' }).click();
      await frame.getByRole('button', { name: 'Undo', exact: true }).press('Escape');
      await page.locator('#playground-status').filter({ hasText: 'Snackbar closed: escape' }).waitFor();

      for (const [id, action, before, result, undo] of [
        ['email-archived-undo', 'Archive email', 'Project notes', 'No messages in Inbox', true],
        ['saved-to-album', 'Save photo', 'Lakeside trail', 'Saved to Vacation', false],
        ['all-changes-saved', 'Save changes', 'Draft up to date', 'Draft up to date', false],
        ['photo-added', 'Add photo', 'Photo library', 'Added to Natural Light', true],
      ] as const) {
        await panel.chooseScenario(page, id);
        const scene = frame.locator('.snackbar-scene');
        const snackbar = frame.locator('.mtrl-snackbar--visible');
        const trigger = scene.getByRole('button', { name: action, exact: true });
        await scene.getByText(before, { exact: true }).waitFor();
        await snackbar.waitFor();
        assert(await panel.scenarioValue(page) === id, `${id}: initially showing the scene changed the scenario`);
        await toggle('visible');
        await snackbar.waitFor({ state: 'hidden' });
        if (id === 'all-changes-saved') {
          await scene.getByRole('textbox', { name: 'Draft' }).fill('Review the layout on Monday.');
          await scene.getByText('Unsaved changes', { exact: true }).waitFor();
        }
        await trigger.click();
        await snackbar.waitFor();
        await scene.getByText(result, { exact: true }).waitFor();
        assert(await trigger.isDisabled(), `${id}: still offers an action after its target was handled`);
        if (id === 'email-archived-undo') await scene.getByText(before, { exact: true }).waitFor({ state: 'detached' });
        if (undo) {
          await snackbar.getByRole('button', { name: 'Undo', exact: true }).click();
          await scene.getByText(before, { exact: true }).waitFor();
          await snackbar.waitFor({ state: 'hidden' });
          assert(await trigger.isEnabled(), `${id}: Undo did not restore the action`);
        } else {
          assert(await snackbar.getByRole('button', { name: 'Undo', exact: true }).count() === 0, `${id}: unexpected Undo`);
        }
        if (id === 'all-changes-saved') {
          await scene.getByRole('textbox', { name: 'Draft' }).fill('Review the layout on Tuesday.');
          await scene.getByText('Unsaved changes', { exact: true }).waitFor();
          await trigger.click();
          await scene.getByText(result, { exact: true }).waitFor();
        }
      }
      await reset();
      await frame.getByRole('button', { name: 'Show snackbar', exact: true }).waitFor();
    } else if (slug === 'tooltip') {
      // Hover and focus show the tooltip. They must not check Visible, leave
      // the scenario, or rewrite the code. That failed on eb6b7ad, where the
      // stage wrote `visible` back.
      const hoverKeeps = async (id: string | null, name: string) => {
        await page.goto(`${server.url}components/tooltip/playground/${id ? `?scenario=${id}` : ''}`);
        await frame.locator('#stage > *').first().waitFor();
        const expected = id ?? 'default';
        assert(await panel.scenarioValue(page) === expected, `${name}: the scenario did not load`);
        const code = await page.locator('#generated-code').innerText();
        const button = frame.getByRole('button', { name, exact: true });
        await button.hover();
        await frame.getByRole('tooltip').waitFor();
        await page.locator('#playground-status').filter({ hasText: 'Tooltip shown' }).waitFor();
        await checked('visible', false);
        assert(await panel.scenarioValue(page) === expected, `${name}: hover changed the scenario`);
        assert(await page.locator('#generated-code').innerText() === code, `${name}: hover changed the code`);
        await button.focus();
        await frame.getByRole('tooltip').waitFor();
        assert(await panel.scenarioValue(page) === expected, `${name}: focus changed the scenario`);
        assert(await page.locator('#generated-code').innerText() === code, `${name}: focus changed the code`);
      };
      await hoverKeeps(null, 'Favorite');
      await hoverKeeps('upload', 'Upload');
      await hoverKeeps('present-now', 'Present now');
      // The Overview's player: Add to playlist's tooltip shows as the page opens, also once the page's other figures have
      // opened theirs (material keeps one open in a page), and gives way to the one the pointer asks for.
      await page.goto(`${server.url}components/tooltip/`);
      const rich = page.locator('section[aria-labelledby="property-variant"] .mtrl-tooltip--rich');
      await rich.scrollIntoViewIfNeeded();
      await rich.getByText('Dismiss', { exact: true }).waitFor();
      const playing = page.locator('[data-tip-app="player"]');
      await playing.evaluate(node => node.closest('.device-stage')!.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const opacity = async (tip: string, value: string) => {
        const node = await playing.locator(`${tip} .mtrl-tooltip`).elementHandle();
        await page.waitForFunction(([shown, wanted]) => getComputedStyle(shown as Element).opacity === wanted, [node, value] as const);
      };
      await opacity('md3-catalog-tooltip-figure', '1');
      await playing.getByRole('button', { name: 'Next', exact: true }).hover();
      await opacity('m-tooltip[text="Next"]', '1');
      await opacity('md3-catalog-tooltip-figure', '0');
      // Each song has its own cover.
      const covers = new Set<string>(), songs = await playing.locator('m-list-item').count();
      for (let song = 0; song < songs; song++) {
        covers.add(await playing.locator('[data-player="cover"]').evaluate(async node => { const image = node as HTMLImageElement; await image.decode(); return image.currentSrc; }));
        await playing.getByRole('button', { name: 'Next', exact: true }).click();
      }
      assert(songs > 0 && covers.size === songs, `${songs} songs show ${covers.size} covers`);
      await page.goto(`${server.url}components/tooltip/playground/`);
      await frame.locator('#stage > *').first().waitFor();
      const target = frame.getByRole('button', { name: 'Favorite', exact: true });
      await target.hover();
      await frame.getByRole('tooltip').waitFor();
      await checked('visible', false);
      await target.press('Escape');
      await frame.getByRole('tooltip').waitFor({ state: 'hidden' });
      await checked('visible', false);
      await page.getByRole('heading', { name: 'Tooltips', exact: true }).hover();
      // Focus leaves the preview for a parent page control first (the panel has no
      // Reset now; the page's Develop tab stands in).
      await page.locator('.navigation-tabs').getByRole('link', { name: 'Develop', exact: true }).focus();
      await target.focus();
      await frame.getByRole('tooltip').waitFor();
      assert(await target.getAttribute('aria-describedby') === await frame.getByRole('tooltip').getAttribute('id'), 'Tooltip is not associated with its target');
      await reset();
      await toggle('showOnFocus');
      await toggle('showOnHover');
      await target.focus();
      await target.hover();
      // Wait beyond the configured delay to verify disabled triggers stay inactive.
      await page.waitForTimeout(450);
      assert(await frame.locator('.mtrl-tooltip').getAttribute('aria-hidden') === 'true', 'Disabled tooltip triggers still show it');
      await toggle('visible');
      await frame.getByRole('tooltip').waitFor();
      await reset();
      assert(await frame.locator('.mtrl-tooltip').count() === 1, 'Tooltip leaked after reset');
    }
    for (const key of ['variant', 'shape', 'position', 'color']) {
      const control = components[slug].controls.find(control => control.key === key);
      for (const option of control?.options || []) {
        await choose(key, option);
        await frame.locator('#stage > *').first().waitFor();
        if (slug === 'progress') await canvasPainted();
        if (slug === 'tooltip') {
          await toggle('visible');
          await frame.getByRole('tooltip').waitFor();
          const bounds = await frame.getByRole('tooltip').boundingBox();
          assert(bounds && bounds.width > 0 && bounds.height > 0, 'Tooltip has no visible size');
          // Escape hides the stage tooltip. It does not clear the Visible control.
          await frame.getByRole('button', { name: 'Favorite', exact: true }).press('Escape');
          await checked('visible', true);
          await toggle('visible');
          await checked('visible', false);
        }
        if (slug === 'snackbar') {
          await frame.getByRole('button', { name: 'Show snackbar' }).click();
          await frame.locator(`.mtrl-snackbar--${option}.mtrl-snackbar--visible`).waitFor();
          await frame.getByRole('button', { name: 'Dismiss', exact: true }).click();
          await checked('visible', false);
        }
      }
    }
    await reset();
    if (slug === 'progress') await frame.locator('.mtrl-progress--linear').waitFor();
    if (slug === 'snackbar') { await frame.getByRole('button', { name: 'Show snackbar' }).click(); await checked('visible', true); }
    if (slug === 'tooltip') { await toggle('visible'); await frame.getByRole('tooltip').waitFor(); }
    if (slug === 'progress' || slug === 'loading-indicator') await canvasPainted();
    // Appearance changes should repaint the current component without replacing it.
    await frame.locator('#stage > *').first().evaluate(element => element.setAttribute('data-appearance-check', 'retained'));
    await panel.chooseTheme(page, 'Blue');
    await panel.chooseMode(page, 'dark');
    await frame.locator('html[data-theme="blue-baseline"][data-theme-mode="dark"]').waitFor();
    assert(await frame.locator('#stage > [data-appearance-check="retained"]').count() === 1, `${slug}: appearance recreated the component`);
    if (slug === 'progress' || slug === 'loading-indicator') await canvasPainted();
    await page.screenshot({ path: `${output}/${slug}-desktop.png`, fullPage: true, animations: 'disabled' });
    // The playground's tabs sit under the page's sticky tab bar once it scrolls: back to the top first.
    await page.evaluate(() => scrollTo(0, 0));
    await panel.leaveRail(page);
    if (await page.locator('.site-rail-drawer[data-open]').count()) await page.screenshot({ path: `${output}/${slug}-rail-drawer-open.png` });
    await panel.showCode(page, true);
    await page.getByRole('button', { name: 'Copy code', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Code copied' }).waitFor();
    const source = await page.evaluate(() => navigator.clipboard.readText());
    assert(source.includes(components[slug].factory) && source === await page.locator('#generated-code').textContent(), `${slug}: copied code is stale`);
    new Bun.Transpiler({ loader: 'js' }).transformSync(source);
    assert(await page.locator('#generated-code .hljs-keyword').count() > 0, `${slug}: no syntax highlighting`);
    await panel.showCode(page, false);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await panel.checkPlaygroundScroll(page, slug, 'fit');
    await page.setViewportSize({ width: 1280, height: 640 });
    await panel.checkPlaygroundScroll(page, slug, 'page');
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${slug}: mobile page overflows horizontally`);
    await page.screenshot({ path: `${output}/${slug}-mobile.png`, fullPage: true, animations: 'disabled' });
    await reset();
    assert(await page.evaluate(() => document.documentElement.dataset.siteTheme) === 'blue-baseline', 'Reset discarded the selected theme');
    await page.setViewportSize({ width: 1440, height: 900 });
    assert(errors.length === 0, errors.join('\n'));
  }
  console.log('Communication browser checks passed.');
} finally {
  await browser.close();
  server.stop(true);
}
