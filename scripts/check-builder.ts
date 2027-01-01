// The layout builder (src/client/playground/builder), used as a reader does: a component pressed, then its place; one
// dragged to a pane; an option typed; a module put in a pane; the devices, whose app stays the same one; the code, which
// follows; and the steps back. CHECK_URL checks a site that runs, SHOTS keeps a picture of each step there.
import { chromium, type Page } from 'playwright';

const running = process.env.CHECK_URL;
if (!running) process.env.MD3_PREVIEW ??= 'next';
const server = running ? null : Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: (await import('../server')).handleRequest });
const base = running ?? server!.url.toString();
const problems: string[] = [];
const expect = (what: string, found: unknown, wanted: unknown) => { if (JSON.stringify(found) !== JSON.stringify(wanted)) problems.push(`${what}: ${JSON.stringify(found)}, not ${JSON.stringify(wanted)}`); };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on('pageerror', error => problems.push(`page error: ${error.message}`));
page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|ERR_/.test(message.text())) problems.push(`console: ${message.text()}`); });
let step = 0;
const shot = async (name: string) => { if (process.env.SHOTS) await page.locator('.playground--builder').screenshot({ path: `${process.env.SHOTS}/${++step}-${name}.png` }); };
const title = (at: Page = page) => at.locator('[data-builder-title]').innerText();
const held = (place: string) => page.locator(`.device-stage__screen ${place} > [data-node]`).evaluateAll(nodes => nodes.map(node => node.localName));
/** Waits for the figure to show what was asked for. */
const until = async (what: string, test: () => Promise<boolean>) => {
  for (let tries = 0; tries < 50; tries++) { if (await test()) return; await page.waitForTimeout(100); }
  problems.push(`${what}: not within 5 s`);
};
/** Presses a row of the panel's list, which material draws in its shadow root. */
const pressRow = (name: string) => page.locator('[data-builder-list]').getByRole('button', { name, exact: true }).first().click({ timeout: 5000 });
const detail = '[slot="detail"] > [data-place="main"]', list = '[slot="list"]';

try {
  await page.goto(new URL('/core/layout/builder/', base).href, { waitUntil: 'networkidle' });
  await page.locator('.playground__builder-places').waitFor({ state: 'attached' });
  // The app's own element: it must stay the same one through every change that is not another scaffold.
  await page.locator('.property-app-window > m-scaffold').evaluate(node => { (node as HTMLElement & { same?: boolean }).same = true; });
  const same = () => page.locator('.property-app-window > m-scaffold').evaluate(node => !!(node as HTMLElement & { same?: boolean }).same);
  const first = () => page.locator('.property-app-window > m-scaffold').evaluate(node => node.firstElementChild?.localName);
  const firstDrawn = await first();
  expect('the detail starts with', await held(detail), ['div', 'm-button']);

  // A press, then its place in the figure.
  await page.locator('[data-add-part="chips"]').click();
  expect('the panel, a component picked up', await title(), 'Place the chips');
  await shot('places');
  const zone = (await page.locator('.playground__builder-place', { hasText: 'Content' }).boundingBox())!;
  await page.mouse.click(zone.x + zone.width / 2, zone.y + zone.height - 20);
  await until('chips in the detail', async () => (await held(detail)).includes('m-chips'));
  await until('the chips chosen', async () => await title() === 'Chips');
  await shot('chips');

  // A drag to the top of the list's pane.
  const from = (await page.locator('[data-add-part="card"]').boundingBox())!, pane = (await page.locator(`.device-stage__screen ${list}`).boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(pane.x + pane.width / 2, pane.y + 60, { steps: 8 });
  await page.mouse.move(pane.x + pane.width / 2, pane.y + 12, { steps: 3 });
  await shot('drag');
  await page.mouse.up();
  await until('a card first in the list', async () => JSON.stringify(await held(list)) === '["m-card","m-list"]');
  await until('the card chosen', async () => await title() === 'Card');
  await shot('card');

  // An option typed: the live card follows.
  const field = page.locator('.playground__builder-options m-text-field[name="title"]');
  await field.locator('input').fill('Saturday at the lake');
  await until('the card\'s title', async () => (await page.locator(`.device-stage__screen ${list} m-card`).evaluate(node => node.outerHTML)).includes('Saturday at the lake'));

  // A press in the app chooses what it is on.
  await page.locator(`.device-stage__screen ${detail} > m-button`).click();
  await until('the button chosen from the app', async () => await title() === 'Button');
  await shot('button');
  const filled = page.locator('.playground__builder-options m-text-field[name="text"] input');
  await filled.fill('Answer');
  await until('the button\'s text', async () => await page.locator(`.device-stage__screen ${detail} > m-button`).innerText() === 'Answer');

  // The same app on each device: one pane on a phone.
  expect('the same app after the changes', await same(), true);
  for (const device of ['phone', 'tablet', 'desktop']) {
    await page.locator('.device-stage__devices button').nth(['phone', 'tablet', 'desktop'].indexOf(device)).click();
    await page.waitForTimeout(600);
    await shot(device);
  }
  expect('the same app on every device', await same(), true);

  // The code follows, in the site's framework.
  await page.locator('.playground--builder').hover();
  await page.locator('.playground--builder .playground__tool--code').click();
  const code = () => page.locator('.playground__source:visible').innerText();
  await until('the code has the card', async () => (await page.locator('.playground__source:visible').count()) > 0 && (await code()).includes('Saturday at the lake') && (await code()).includes('Answer'));
  await shot('code');
  await filled.fill('Answer now');
  await until('the code follows', async () => (await code()).includes('Answer now'));
  await page.locator('.playground--builder .playground__tool--code').click();

  // Back, and back again: the card's title and the card go last in, first out.
  const undo = page.locator('[data-builder-does="undo"]');
  for (let steps = 0; steps < 5; steps++) { await undo.click(); await page.waitForTimeout(250); }
  await until('the layout as it was', async () => JSON.stringify([await held(list), await held(detail)]) === '[["m-list"],["div","m-button"]]');
  expect('the text as it was', await page.locator(`.device-stage__screen ${detail} > m-button`).innerText(), 'Reply');

  // A module in place of the message, by the panel's list.
  await page.locator('[data-add-scaffold="form"]').click();
  await pressRow('Detail');
  await until('a form in the detail', async () => (await held(detail)).filter(name => name === 'm-text-field').length === 2);
  await shot('form');
  expect('the same app with another module', await same(), true);

  // With the keyboard alone: a component, its place in the panel's list, and the focus on what is now edited, seen.
  await page.locator('[data-add-part="switch"] button').focus();
  await page.keyboard.press('Enter');
  await until('a place asked for', async () => await title() === 'Place the switch');
  await page.locator('[data-builder-list]').getByRole('button', { name: 'List', exact: true }).first().focus();
  await page.keyboard.press('Enter');
  await until('a switch in the list', async () => (await held(list)).includes('m-switch'));
  await until('the switch chosen', async () => await title() === 'Switch');
  expect('the focus on the title, seen', await page.locator('[data-builder-title]').evaluate(node => document.activeElement === node && getComputedStyle(node).outlineStyle === 'solid'), true);

  // The navigation taken out, then put back: its bar or its rail, whichever the width asks for.
  await page.locator('.device-stage__screen m-navigation-rail').click({ position: { x: 20, y: 400 } });
  await until('the navigation chosen', async () => await title() === 'Navigation');
  await page.locator('[data-builder-body] [data-builder-does="remove"]').click();
  await until('no navigation', async () => await page.locator('.device-stage__screen :is(m-navigation-rail, m-navigation-bar)').count() === 0);
  await page.locator('[data-add-part="navigation"]').click();
  await pressRow('Navigation');
  await until('the rail again', async () => await page.locator('.device-stage__screen m-navigation-rail').isVisible());
  // It opens to its labels beside their icons, as the one before it.
  await until('the rail expanded', async () => await page.locator('.device-stage__screen m-navigation-rail').evaluate(node => (node as HTMLElement).offsetWidth) >= 220);
  expect('one navigation at a time', await page.locator('.device-stage__screen m-navigation-bar').isVisible(), false);
  expect('the scaffold\'s own rules stay first', await first(), firstDrawn);
  await page.waitForTimeout(600);
  await shot('navigation');
} catch (error) {
  problems.push(`stopped: ${(error as Error).message}`);
  await shot('stopped').catch(() => {});
} finally {
  await browser.close();
  server?.stop(true);
}
if (problems.length) { console.error(`The builder: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`); process.exit(1); }
console.log('The builder: components placed, dragged and changed, the same app on every device, its code and its steps back. OK');
process.exit(0);
