// The property blocks on a component's Overview (src/client/playground), on the dialog's:
// its open and close contract, its code view and framework menu, its own mode, its corners and row, and its
// icon buttons, which show only while the pointer or keyboard focus is in the block. BASE_URL checks a running
// server; without it the check serves the site itself.
import { chromium, type Locator } from 'playwright';
import { switchMode } from './panel-driver';

const server = process.env.BASE_URL ? null : Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: (await import('../server')).handleRequest });
const base = (process.env.BASE_URL ?? server!.url.href).replace(/\/$/, '');
const browser = await chromium.launch();
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
async function until(read: () => Promise<unknown>, want: unknown, message: string) {
  let got: unknown;
  for (let i = 0; i < 50; i++) { got = await read(); if (got === want) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  throw new Error(`${message}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
}
const opacity = (locator: Locator) => locator.evaluate(node => getComputedStyle(node).opacity);

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await context.addInitScript(() => { try { localStorage.removeItem('md3-example-framework'); } catch { /* none */ } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${base}/components/dialog/`, { waitUntil: 'networkidle' });
  // Size by its heading: the Expressive section now comes first.
  const size = page.locator('[aria-labelledby="property-size"] .playground-group').first();
  const blocks = size.locator('.playground');
  assert(await blocks.count() === 3, 'Size has three blocks');
  const medium = blocks.nth(1);
  await medium.scrollIntoViewIfNeeded();
  await until(() => medium.locator('.mtrl-dialog--visible').count(), 1, 'the medium dialog shows open');

  // Corners: the column's outside only; the Dividers row side by side.
  const radii = await blocks.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).borderRadius));
  assert(JSON.stringify(radii) === JSON.stringify(['12px 12px 0px 0px', '0px', '0px 0px 12px 12px']), `Size's corners: ${radii}`);
  // The Dividers section's row only: Opening and closing, below it, is a row of three.
  const row = await page.locator('[aria-labelledby="property-divider"] .playground-group--row .playground').evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().top)));
  assert(row.length === 2 && row[0] === row[1], `Dividers side by side: ${row}`);

  // The icon buttons show with the pointer in the block, not away from it, and with keyboard focus.
  const code = medium.locator('.playground__tool--code');
  await page.mouse.move(2, 2);
  await until(() => opacity(code), '0', 'the code button hides with the pointer away');
  await medium.hover();
  await until(() => opacity(code), '1', 'the code button shows with the pointer in the block');

  // Open and close: the open button is off while the dialog is open, on once it closes, and opens it again.
  const open = medium.locator('.playground__tool--open');
  assert(await open.isDisabled(), 'the open button is off while the dialog is open');
  const height = await medium.evaluate(node => node.getBoundingClientRect().height);
  await medium.getByRole('button', { name: 'Cancel' }).click();
  await until(() => open.isDisabled(), false, 'the open button turns on once the dialog closes');
  await until(() => medium.evaluate(node => Math.round(node.getBoundingClientRect().height)), Math.round(height), 'the block keeps its height');
  await open.click();
  await until(() => medium.locator('.mtrl-dialog--visible').count(), 1, 'the open button opens the dialog again');
  assert(await open.isDisabled(), 'and turns off again');

  // The code view: in the value's place, the block's height kept, vanilla first; the framework menu switches every view.
  await medium.hover();
  await code.click();
  const view = medium.locator('.playground__code');
  assert(await view.isVisible() && !await medium.locator('.property-value').isVisible(), 'the code takes the value\'s place');
  assert(Math.round(await medium.evaluate(node => node.getBoundingClientRect().height)) === Math.round(height), 'the code view keeps the block\'s height');
  assert((await view.locator('pre:visible').innerText()).startsWith("import { createDialog, createRadios } from 'material';"), 'vanilla shows first');
  assert(await view.locator('pre:visible').count() === 1, 'one framework\'s code shows');
  await view.locator('.playground__tool--framework').click();
  const menu = page.locator('.playground__framework-menu.mtrl-menu--visible');
  await menu.waitFor();
  // The menu grows as it opens: measured once it has.
  await until(() => menu.evaluate(node => node.getAnimations({ subtree: true }).every(animation => animation.playState !== 'running')), true, 'the menu has opened');
  const menuBox = (await menu.boundingBox())!;
  const items = await menu.locator('.mtrl-menu__item').evaluateAll(nodes => nodes.map(node => {
    const text = node.querySelector('.mtrl-menu__item-text')!, box = text.getBoundingClientRect();
    return { name: text.textContent, width: box.width, height: (node as HTMLElement).offsetHeight, start: box.left - node.getBoundingClientRect().left };
  }));
  assert(items.length === 6 && items.every(item => item.name && item.width > 10 && item.height === 32 && item.start > 30), `six dense rows, each with its logo, its name and its padding: ${JSON.stringify(items)}`);
  // The pointer leaves the block for the menu: the block's buttons stay while it is open.
  await page.mouse.move(menuBox.x + menuBox.width / 2, menuBox.y + menuBox.height / 2);
  await page.waitForTimeout(300);
  assert(await view.locator('.playground__tool--framework').evaluate(node => getComputedStyle(node).opacity) === '1', 'the code view\'s buttons stay while its menu is open');
  const flagged = () => medium.evaluate(node => node.hasAttribute('data-playground-menu'));
  assert(await flagged(), 'the block knows its menu is open');
  await page.keyboard.press('Escape');
  await until(flagged, false, 'Escape closes the menu and clears the flag');
  await view.locator('.playground__tool--framework').click();
  await menu.waitFor();
  await menu.locator('[data-id="react"]').click();
  await until(() => page.evaluate(() => document.documentElement.dataset.framework), 'react', 'the choice is the site\'s framework');
  await until(flagged, false, 'a choice closes the menu and clears the flag');
  assert((await view.locator('pre:visible').innerText()).includes("from 'material/react'"), 'the view shows React');
  assert(await view.locator('.playground__copy').count() === 1, 'the code view has its copy button');
  await view.locator('.playground__copy').click();
  assert((await page.evaluate(() => navigator.clipboard.readText())).includes("from 'material/react'"), 'copy copies the code shown');
  await page.evaluate(() => { document.documentElement.dataset.framework = 'vanilla'; });
  await code.click();
  assert(await medium.locator('.property-value').isVisible(), 'the value comes back');

  // Its own mode: the block alone switches, its neighbours keep the page's.
  const first = blocks.nth(0);
  const background = (locator: Locator) => locator.evaluate(node => getComputedStyle(node).backgroundColor);
  const before = await background(first);
  await medium.hover();
  await switchMode(page, medium.locator('.playground__tool--mode'), medium);
  assert(await medium.getAttribute('data-theme-mode') === 'dark', 'the block switches to dark');
  assert(await background(medium) !== before && await background(first) === before, 'only that block changes');
  await switchMode(page, medium.locator('.playground__tool--mode'), medium);
  assert(await medium.getAttribute('data-theme-mode') === null, 'and back to the page\'s mode');

  // The menu's: its own button opens and closes it; a choice or Escape closes it, the block keeps its height.
  await page.goto(`${base}/components/menu/`, { waitUntil: 'networkidle' });
  const menuBlock = page.locator('section[aria-labelledby="property-variant"] .playground').first();
  await menuBlock.scrollIntoViewIfNeeded();
  const surfaceMenu = menuBlock.locator('md3-catalog-menu-figure');
  const menuShown = () => surfaceMenu.evaluate(node => node.shadowRoot!.querySelector('.mtrl-menu')!.classList.contains('mtrl-menu--visible'));
  await until(menuShown, true, 'the menu shows open as the page loads');
  const menuHeight = Math.round(await menuBlock.evaluate(node => node.getBoundingClientRect().height));
  await surfaceMenu.locator('[data-id="viewing"]').click();
  await until(menuShown, false, 'a choice closes the menu');
  assert(Math.round(await menuBlock.evaluate(node => node.getBoundingClientRect().height)) === menuHeight, 'the menu\'s block keeps its height');
  await surfaceMenu.getByRole('button', { name: 'Mode' }).click();
  await until(menuShown, true, 'its button opens it again');
  await page.keyboard.press('Escape');
  await until(menuShown, false, 'Escape closes it');
  await menuBlock.hover();
  await menuBlock.locator('.playground__tool--code').click();
  assert((await menuBlock.locator('.playground__code pre:visible').innerText()).startsWith("import { createMenu, createButton } from 'material';"), 'the menu\'s code, with the button that opens it');
  // Edited, the Web Components code rebuilds the menu shown.
  await menuBlock.locator('.playground__tool--code').click();
  await page.evaluate(() => { document.documentElement.dataset.framework = 'html'; });
  await menuBlock.locator('.playground__tool--code').click();
  await menuBlock.locator('pre[data-framework="html"]').evaluate(pre => { pre.textContent = pre.textContent!.replace('>Viewing<', '>Edited<').replace('<m-menu ', '<m-menu color="vibrant" '); });
  await menuBlock.locator('.playground__tool--code').click();
  await until(() => surfaceMenu.evaluate(node => node.shadowRoot!.querySelector('.mtrl-menu__item')!.textContent!.trim()), 'Edited', 'an edit of the code shows in the menu');

  // The JavaScript code's edits apply the same way, read as data (the owner, 2026-12-15): the Slider Inset
  // icon set, an edited value reaches its slider, and what the reader cannot take says so and changes nothing.
  await page.goto(`${base}/components/slider/`, { waitUntil: 'networkidle' });
  const sliderSet = page.locator('section[aria-labelledby="property-icon"] .playground').first();
  await sliderSet.scrollIntoViewIfNeeded();
  const firstSlider = sliderSet.locator('m-slider').first();
  await until(() => firstSlider.getAttribute('value'), '60', 'the set serves its first slider at 60');
  await sliderSet.hover();
  await page.evaluate(() => { document.documentElement.dataset.framework = 'vanilla'; });
  await sliderSet.locator('.playground__tool--code').click();
  const vanillaPre = sliderSet.locator('pre[data-framework="vanilla"]');
  await vanillaPre.waitFor();
  assert((await vanillaPre.innerText()).includes('createSlider({'), 'the set\'s JavaScript code, its factory calls');
  await vanillaPre.evaluate(pre => { pre.textContent = pre.textContent!.replace('value: 60', 'value: 20'); });
  await sliderSet.locator('.playground__tool--code').click();
  await until(() => firstSlider.getAttribute('value'), '20', 'an edit of the JavaScript code shows in the preview');
  assert(await sliderSet.locator('m-slider').nth(1).getAttribute('value') === '70', 'the set\'s second slider keeps its own value');
  // A value the reader cannot take: the reason shows in the code view, the first click back stays there, and
  // a second goes back with the preview as it was.
  await sliderSet.locator('.playground__tool--code').click();
  await vanillaPre.evaluate(pre => { pre.textContent = pre.textContent!.replace('value: 20', 'value: (globalThis.md3EditRan = 1)'); });
  await sliderSet.locator('.playground__tool--code').click();
  assert((await sliderSet.locator('.playground__status-message').textContent()) === 'Only plain values apply to the preview: a function value.', 'a refusal names what the code has');
  assert(await sliderSet.locator('.playground__code').isVisible(), 'the first click back stays in the code view with the reason');
  await sliderSet.locator('.playground__tool--code').click();
  assert(await sliderSet.locator('.playground__code').isHidden(), 'a second click goes back to the preview');
  await until(() => firstSlider.getAttribute('value'), '20', 'a refused edit changes nothing');
  assert(await sliderSet.evaluate(() => (globalThis as { md3EditRan?: number }).md3EditRan) === undefined, 'a refused edit executes nothing');

  // A sheet, as itself (its open attribute): its close button closes it and its scrim fades, the block's button
  // opens it again; a modal figure's scrim closes it.
  await page.goto(`${base}/components/side-sheet/`, { waitUntil: 'networkidle' });
  const sideBlock = page.locator('.property-section .playground').nth(1);
  await sideBlock.scrollIntoViewIfNeeded();
  const sideSheet = sideBlock.locator('m-side-sheet');
  const sideOpen = () => sideSheet.evaluate(node => node.hasAttribute('open'));
  await sideSheet.getByRole('button', { name: 'Close' }).click();
  await until(sideOpen, false, 'the side sheet closes');
  await until(() => sideBlock.locator('.playground__tool--open').isDisabled(), false, 'its block\'s button turns on');
  await until(() => sideBlock.locator('.property-sheet-scrim').evaluate(node => getComputedStyle(node).opacity), '0', 'its scrim goes with it');
  await sideBlock.hover();
  await sideBlock.locator('.playground__tool--open').click();
  await until(sideOpen, true, 'the block\'s button opens it again');
  // Pressed where the reader sees it: the stage's camera cuts the screen, and the sheet and its toolbar lie over it.
  const seen = await sideBlock.evaluate(block => {
    const scrim = block.querySelector('.property-sheet-scrim')!, stage = block.querySelector('.device-stage__viewport')!.getBoundingClientRect();
    for (let y = Math.max(stage.top, 0) + 8; y < Math.min(stage.bottom, innerHeight); y += 12) for (let x = stage.left + 8; x < stage.right; x += 12) if (document.elementFromPoint(x, y) === scrim) return { x, y };
    return null;
  });
  assert(seen, 'a part of its scrim shows, on top of the page behind it');
  await page.mouse.click(seen.x, seen.y);
  await until(sideOpen, false, 'its scrim closes it');

  // A snackbar, in place: its action closes it and it stays in the page; the block's button shows it again.
  await page.goto(`${base}/components/snackbar/`, { waitUntil: 'networkidle' });
  const snackCards = page.locator('.property-section .playground:not(:has([data-snack-app]))');
  const snackBlock = snackCards.nth(1);
  await snackBlock.scrollIntoViewIfNeeded();
  const snack = snackBlock.locator('md3-catalog-snackbar-figure');
  const snackShown = () => snack.evaluate(node => node.shadowRoot!.querySelector('.mtrl-snackbar')!.classList.contains('mtrl-snackbar--visible'));
  await until(snackShown, true, 'the snackbar shows as the page loads');
  await snack.getByRole('button', { name: 'Undo' }).click();
  await until(snackShown, false, 'its action closes it');
  await snackBlock.hover();
  await snackBlock.locator('.playground__tool--open').click();
  await until(snackShown, true, 'the block\'s button shows it again');
  assert(await snackCards.nth(0).locator('.playground__tool--open').count() === 0, 'a message alone has no button to show it again');

  // On load, with the components' scripts late, a figure is never shown before its components are drawn.
  for (const slug of ['split-button', 'button', 'fab-menu', 'menu']) {
    const cold = await context.newPage();
    let late = 0;
    await cold.route(/\/dist\/chunk-.*\.js/, async route => {
      const response = await route.fetch();
      const body = await response.text();
      if (/defineElement|customElements\.define/.test(body) && !body.includes('playground__tool')) { late++; await new Promise(resolve => setTimeout(resolve, 700)); }
      await route.fulfill({ response, body });
    });
    await cold.addInitScript(() => {
      const seen = window as unknown as { rawFrames: string[] };
      seen.rawFrames = [];
      const look = () => {
        for (const block of document.querySelectorAll('.playground')) {
          const figure = [...block.children].find(child => !child.classList.contains('playground__corner') && !child.classList.contains('playground__code'));
          if (!figure || getComputedStyle(figure).visibility === 'hidden') continue;
          const raw = [...figure.querySelectorAll('*'), figure].find(node => node.localName.includes('-') && !/-item$|^m-(radio|chip)$/.test(node.localName) && !node.shadowRoot
            // The layer over a device's app, empty until its menu or tooltip is there: the app shows without waiting for it.
            && !(node.matches('.device-stage .property-app > .property-surface:empty') && getComputedStyle(node).position === 'absolute'));
          if (raw) seen.rawFrames.push(raw.localName);
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await cold.goto(`${base}/components/${slug}/`, { waitUntil: 'commit' });
    await cold.waitForSelector('.component-hero .playground[data-playground-fitted]');
    await cold.waitForTimeout(1000);
    const raw = await cold.evaluate(() => [...new Set((window as unknown as { rawFrames: string[] }).rawFrames)]);
    assert(late > 0, `${slug}: the components' scripts were held back`);
    assert(raw.length === 0, `${slug} shows undrawn components on load: ${raw.join(', ')}`);
    await cold.close();
  }

  assert(errors.length === 0, `page errors: ${errors.join('; ')}`);
  // A set: a property's values on one stage, its code holding them all; edited in one framework, then in another.
  await page.goto(`${base}/components/button-group/`, { waitUntil: 'networkidle' });
  const set = page.locator('section[aria-labelledby="property-kind"] .playground');
  await set.scrollIntoViewIfNeeded();
  const labels = () => set.locator('m-button-group').evaluateAll(groups => groups.map(group => [...group.shadowRoot!.querySelectorAll('button')].map(button => button.textContent!.trim() || button.getAttribute('aria-label')).join('|')).join(' '));
  const asServed = await labels();
  for (const [framework, text] of [['html', 'Fortnight'], ['react', 'Quarter']] as const) {
    await page.evaluate(id => { document.documentElement.dataset.framework = id; }, framework);
    await set.hover();
    await set.locator('.playground__tool--code').click();
    await set.locator(`pre[data-framework="${framework}"]`).evaluate((pre, label) => { pre.textContent = pre.textContent!.replace('>Week<', `>${label}<`); }, text);
    await set.locator('.playground__tool--code').click();
    await until(labels, asServed.replace('Week', text), `a set's edit in ${framework} shows, the rest as it was`);
  }
  // Lazy playground code on Carousel: zero inline <pre> on load, opens Code, switches framework, copies, and respects loop option.
  await page.evaluate(() => { document.documentElement.dataset.framework = 'vanilla'; });
  await page.goto(`${base}/components/carousel/`, { waitUntil: 'networkidle' });
  assert(await page.locator('.playground__source').count() === 0, 'Carousel Overview inlines zero playground code blocks on load');
  const carouselBlock = page.locator('.property-section .playground').first();
  await carouselBlock.scrollIntoViewIfNeeded();
  const carouselCodeBtn = carouselBlock.locator('.playground__tool--code');
  await carouselBlock.hover();
  await carouselCodeBtn.click();
  const carouselView = carouselBlock.locator('.playground__code');
  await carouselView.locator('pre:visible').waitFor();
  assert((await carouselView.locator('pre:visible').innerText()).includes('createCarousel'), 'Carousel lazy code loads Vanilla first');
  await carouselView.locator('.playground__tool--framework').click();
  const carouselMenu = page.locator('.playground__framework-menu.mtrl-menu--visible');
  await carouselMenu.waitFor();
  await carouselMenu.locator('[data-id="react"]').click();
  await until(() => carouselView.locator('pre:visible').innerText().then(t => t.includes("from 'material/react'")), true, 'Carousel lazy code switches to React');
  await carouselView.locator('.playground__copy').click();
  assert((await page.evaluate(() => navigator.clipboard.readText())).includes("from 'material/react'"), 'Carousel lazy code copies the active framework');
  await carouselCodeBtn.click();
  await carouselBlock.hover();
  await carouselBlock.locator('.playground__tool--option[data-playground-option="loop"]').click();
  await carouselCodeBtn.click();
  await until(() => carouselView.locator('pre:visible').innerText().then(t => t.includes('loop')), true, 'Carousel lazy code updates when loop option is toggled');

  console.log('Property blocks: corners and row, buttons on hover, open and close (button off while open, height kept, reopen), code in place in six frameworks with its menu and copy, a block\'s own mode; the menu\'s blocks (its button, a choice and Escape, its code); a side sheet (close, scrim, reopen) and a snackbar (action, show again); Carousel lazy code (open, framework switch, copy, loop).');
} finally {
  await browser.close();
  server?.stop();
}
