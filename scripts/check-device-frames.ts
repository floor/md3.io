// A phone's frame is a real compact window, zoomed whole to its place (the owner, 2026-12-24; component-pages.css):
// its screen is 412 CSS pixels wide, its status bar lays out time and icons apart, and nothing in it is cut by the
// frame. Content a pane or list inside the screen clips or scrolls is its own (a feed's next cards), not the frame's.
// A device stage's phone (styles/device-stage.css) is held to the same, at its own model's width.
// Checked on the pages that show such phones, wide and narrow, light and dark.
// A stage also fills its block, keeps the device in sight when its size changes under a view the reader chose, and an app in it keeps the
// keyboard's place when the row, or the button, that had it goes.
import { chromium, type Page } from 'playwright';
import { handleRequest } from '../server';

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const base = server.url.toString();
const PAGES = ['/blog/material-3-23-0/', '/components/dialog/', '/core/layout/scaffold/'];
const SETTINGS = [{ width: 1440, scheme: 'dark' }, { width: 390, scheme: 'light' }] as const;
const PHONE = '.property-device--scaffold.property-device--phone, .device-stage__device--phone';
const FRAME = '.property-device, .device-stage__device--phone';
const problems: string[] = [];

async function framesOf(page: Page) {
  return page.locator(FRAME).evaluateAll((frames, phone) => frames.map(frame => {
    const screen = frame.querySelector<HTMLElement>('.property-device__screen, .device-stage__display')!;
    const box = screen.getBoundingClientRect();
    const zoom = box.width / screen.offsetWidth || 1;
    // Upwards through shadow roots to the screen: an element inside a box that clips on its own is that box's.
    const ownClip = (node: Element) => {
      let up: Element | null = node.parentElement ?? ((node.getRootNode() as ShadowRoot).host ?? null);
      while (up && up !== screen) {
        if (getComputedStyle(up).overflowY !== 'visible') return true;
        up = up.parentElement ?? ((up.getRootNode() as ShadowRoot).host ?? null);
      }
      return false;
    };
    const all = (root: ParentNode): Element[] => [...root.querySelectorAll('*')].flatMap(node => [node, ...(node.shadowRoot ? all(node.shadowRoot) : [])]);
    const cut = all(screen).filter(node => {
      const r = node.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(node).position === 'fixed' || ownClip(node)) return false;
      return r.bottom > box.bottom + 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.left < box.left - 1;
    }).map(node => `${node.localName}${node.classList[0] ? `.${node.classList[0]}` : ''}`);
    const status = screen.querySelector<HTMLElement>(':scope > :is(.catalog-frame__status, .device-stage__bar)');
    const [time, icons] = status ? [status.querySelector('[data-clock]'), status.querySelector('.status-icons')].map(node => node?.getBoundingClientRect()) : [];
    return {
      name: frame.className.replace(/\b(?:property-device|device-stage__device)(?:--)?/g, '').trim(),
      phone: frame.matches(phone),
      width: Math.round(screen.offsetWidth),
      wanted: parseFloat((frame as HTMLElement).style.getPropertyValue('--window-width')) || 412,
      zoom,
      cut: [...new Set(cut)].slice(0, 4),
      // Time and icons sit apart: the time at the start, the icons at the end, a gap of at least a third of the bar.
      statusApart: !status || !time || !icons ? true : icons.left - time.right > box.width / 3,
    };
  }), PHONE);
}

/** The device against its stage: how much of it is in sight on each axis, and its scale. */
const seen = (page: Page, app: string) => page.locator(app).evaluate(node => {
  const stage = node.closest('.device-stage')!, device = stage.querySelector<HTMLElement>('.device-stage__device')!;
  const a = stage.querySelector('.device-stage__viewport')!.getBoundingClientRect(), b = device.getBoundingClientRect();
  return { across: Math.round(Math.min(a.right, b.right) - Math.max(a.left, b.left)), down: Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)),
    width: Math.round(b.width), height: Math.round(b.height), scale: Math.round(b.width / device.offsetWidth * 100) };
});
const toStage = (page: Page, app: string) => page.locator(app).evaluate(node => node.closest('.device-stage')!.scrollIntoView({ block: 'center', behavior: 'instant' }));

/** A stage made narrower under the reader's own view: moved, it keeps its scale and a part of the device in sight; fitted, the whole device. */
async function checkResize(page: Page) {
  const app = '[data-menu-app="files"]', stage = page.locator('.device-stage').filter({ has: page.locator(app) });
  for (const how of ['moved', 'fitted'] as const) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(new URL('/components/menu/', base).href, { waitUntil: 'networkidle' });
    await toStage(page, app);
    if (how === 'moved') {
      await stage.locator('.device-stage__viewport').focus();
      for (let press = 0; press < 40; press++) await page.keyboard.press('ArrowLeft');
    } else await stage.locator('[data-zoom="fit"]').evaluate(node => (node as HTMLElement).click());
    const before = await seen(page, app);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    const after = await seen(page, app);
    if (how === 'moved' && (after.across < 48 || after.down < 48)) problems.push(`A moved device leaves its stage when the window narrows: ${JSON.stringify(after)}`);
    if (how === 'moved' && after.scale !== before.scale) problems.push(`A moved device loses the reader's scale when the window narrows: ${before.scale}%, then ${after.scale}%`);
    if (how === 'fitted' && (after.across < after.width - 1 || after.down < after.height - 1)) problems.push(`A fitted device is not whole when the window narrows: ${JSON.stringify(after)}`);
  }
}

/** The control that has the focus, through the shadow roots, by its name or its text. */
const focused = (page: Page) => page.evaluate(() => {
  let node = document.activeElement;
  while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
  if (!node || node === document.body) return 'nothing';
  // A button's own text is its host's, shown through a slot.
  return node.getAttribute('aria-label') ?? (node.textContent!.trim() || (node.getRootNode() as ShadowRoot).host?.textContent!.trim());
});
const focusIs = async (page: Page, wanted: string, after: string) => {
  // Long enough for a list to have drawn its rows again.
  await page.waitForTimeout(400);
  const now = await focused(page);
  if (now !== wanted) problems.push(`${after}: the focus is on ${now}, not on ${wanted}`);
};

/** Each file's menu opens whole in the part of the device its stage shows, above its button where there is no room below. */
async function checkMenus(page: Page) {
  await page.goto(new URL('/components/menu/', base).href, { waitUntil: 'networkidle' });
  const app = '[data-menu-app="files"]', files = page.locator(app);
  await toStage(page, app);
  // The first row's menu opens with the page, over the next rows' buttons.
  await files.getByRole('button', { name: /^Options for / }).first().focus();
  await page.keyboard.press('Escape');
  const seenRows = await files.getByRole('button', { name: /^Options for / }).evaluateAll((buttons, app) => {
    const stage = document.querySelector(app)!.closest('.device-stage__viewport')!.getBoundingClientRect();
    return buttons.filter(button => { const box = button.getBoundingClientRect(); return box.top >= stage.top && box.bottom <= stage.bottom; }).map(button => button.getAttribute('aria-label')!);
  }, app);
  if (seenRows.length < 3) problems.push(`The files app shows ${seenRows.length} rows, not 3 or more`);
  for (const name of seenRows) {
    await files.getByRole('button', { name, exact: true }).click();
    await page.waitForTimeout(150);
    const cut = await files.evaluate(node => {
      const menu = node.querySelector('md3-catalog-menu-figure')!.shadowRoot!.querySelector('.mtrl-menu--visible')?.getBoundingClientRect();
      const stage = node.closest('.device-stage__viewport')!.getBoundingClientRect();
      return menu ? Math.round(Math.max(stage.top - menu.top, menu.bottom - stage.bottom)) : null;
    });
    if (cut === null) problems.push(`${name}: its menu does not open`);
    else if (cut > 0) problems.push(`${name}: its stage cuts ${cut}px of its menu`);
    await page.keyboard.press('Escape');
  }
}

/** What opens in the top layer is drawn at its device's scale: a tooltip of 24px, on a device zoomed out. */
async function checkScale(page: Page) {
  await page.goto(new URL('/components/tooltip/', base).href, { waitUntil: 'networkidle' });
  const app = '[data-tip-app="player"]', player = page.locator(app), stage = page.locator('.device-stage').filter({ has: player });
  await toStage(page, app);
  await stage.locator('[data-zoom="out"]').evaluate(node => { for (let step = 0; step < 2; step++) (node as HTMLElement).click(); });
  await player.getByRole('button', { name: 'Next', exact: true }).focus();
  await player.locator('m-tooltip[text="Next"] [role="tooltip"]').waitFor();
  await page.waitForTimeout(300);
  const { scale } = await seen(page, app);
  const height = await player.locator('m-tooltip[text="Next"] .mtrl-tooltip').evaluate(node => node.getBoundingClientRect().height);
  if (scale > 90) problems.push(`The player's device is at ${scale}%, not zoomed out`);
  if (Math.abs(height - 24 * scale / 100) > 1) problems.push(`A tooltip in a device at ${scale}% is ${height.toFixed(1)}px high, not ${(24 * scale / 100).toFixed(1)}px`);
}

/** A list's dividers in a scaled device are all drawn, as strongly as each other: `zoom` lost three of these four. */
async function checkLines(page: Page) {
  await page.goto(new URL('/components/carousel/', base).href, { waitUntil: 'networkidle' });
  const clip = await page.locator('.component-hero__scene .device-stage').evaluate(stage => {
    const deep = (root: ParentNode): Element[] => [...root.querySelectorAll('*')].flatMap(node => [node, ...(node.shadowRoot ? deep(node.shadowRoot) : [])]);
    const bottom = stage.getBoundingClientRect().bottom, lines = deep(stage).filter(node => node.classList.contains('mtrl-list__divider')).map(node => node.getBoundingClientRect()).filter(line => line.bottom < bottom - 4);
    return lines.map(line => ({ x: Math.round(line.x + 24), y: Math.round(line.y) - 4, width: 4, height: 9 }));
  });
  if (clip.length < 2) problems.push(`The carousel's header shows ${clip.length} dividers, too few to compare`);
  const inks: number[] = [];
  for (const area of clip) inks.push(await page.evaluate(async source => {
    const image = new Image(); image.src = source; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
    const context = canvas.getContext('2d')!; context.drawImage(image, 0, 0);
    const pixels = context.getImageData(1, 0, 1, image.height).data, light = (y: number) => pixels[y * 4]! + pixels[y * 4 + 1]! + pixels[y * 4 + 2]!;
    return Array.from({ length: image.height }, (_, y) => Math.abs(light(0) - light(y))).reduce((sum, one) => sum + one, 0);
  }, `data:image/png;base64,${(await page.screenshot({ clip: area })).toString('base64')}`));
  if (Math.min(...inks) < Math.max(...inks) / 2) problems.push(`The dividers in the carousel's header are uneven: ${inks.join(', ')}`);
}

async function checkFocus(page: Page) {
  const open = async (path: string, app: string) => { await page.goto(new URL(path, base).href, { waitUntil: 'networkidle' }); await toStage(page, app); return page.locator(app); };
  const press = async (button: ReturnType<Page['locator']>) => { await button.focus(); await page.keyboard.press('Enter'); };
  // The menu's files: each deleted from its own menu, down to none.
  const files = await open('/components/menu/', '[data-menu-app="files"]');
  const options = files.getByRole('button', { name: /^Options for / });
  await options.first().focus();
  await page.keyboard.press('Escape');
  const names = await options.evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')!));
  const remove = async (name: string, wanted: string) => {
    await press(files.getByRole('button', { name, exact: true }));
    await press(files.getByRole('menuitem', { name: 'Delete' }));
    await focusIs(page, wanted, `${name}, Delete`);
  };
  await remove(names[0]!, names[1]!);
  await remove(names.at(-1)!, names.at(-2)!);
  for (let at = 1; at < names.length - 1; at++) await remove(names[at]!, names[at + 1] === names.at(-1) ? 'No files left' : names[at + 1]!);
  // The inbox's messages, archived.
  const inbox = await open('/components/snackbar/', '[data-snack-app="inbox"]');
  const archive = inbox.getByRole('button', { name: /^Archive / });
  const [first, second] = await archive.evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')!));
  await press(inbox.getByRole('button', { name: first!, exact: true }));
  await focusIs(page, second!, first!);
  // The upload's Cancel goes once pressed: the button that starts it again is next to it.
  const upload = await open('/components/progress/', '[data-wait-app="photos"]');
  await press(upload.getByRole('button', { name: 'Cancel', exact: true }));
  await focusIs(page, 'Upload again', 'Cancel the upload');
}

/** A stage fills its playground's block, its number and its buttons floating over it, and its open settings are clear of both. */
async function checkFill(page: Page) {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(new URL('/components/side-sheet/', base).href, { waitUntil: 'networkidle' });
    const block = page.locator('section[aria-labelledby="property-variant"] .playground--staged').first();
    await block.locator('.playground__tool--settings').evaluate(node => (node as HTMLElement).click());
    await page.waitForTimeout(400);
    const said = await block.evaluate(node => {
      const own = node.getBoundingClientRect(), stage = node.querySelector('.device-stage')!.getBoundingClientRect(), settings = node.querySelector('.device-stage__settings')!.getBoundingClientRect();
      const floating = [...node.querySelectorAll('.property-number, :scope > .playground__corner')].map(part => ({ name: part.className, box: part.getBoundingClientRect() }));
      return [
        ...(Math.abs(own.width - stage.width) > 1 || Math.abs(own.height - stage.height) > 1 ? [`the stage is ${Math.round(stage.width)} by ${Math.round(stage.height)} in a block of ${Math.round(own.width)} by ${Math.round(own.height)}`] : []),
        ...(settings.height < 32 ? ['its settings do not open'] : []),
        ...(floating.length < 3 ? [`${floating.length} floating parts, not its number and its corners`] : []),
        ...floating.filter(({ box }) => box.left < own.left || box.right > own.right || box.top < own.top || box.bottom > settings.top + 1).map(({ name }) => `${name} is outside the block or over its settings`),
      ];
    });
    problems.push(...said.map(what => `A side sheet's stage at ${width}px: ${what}`));
  }
}

/** A search in a device opens where its bar is, and dims its device's screen, not the window. */
async function checkSearch(page: Page) {
  await page.goto(new URL('/components/search/', base).href, { waitUntil: 'networkidle' });
  const read = (app: Element) => {
    const root = app.querySelector('m-search')!.shadowRoot!, field = root.querySelector('input')!.getBoundingClientRect(), box = app.getBoundingClientRect();
    const scrim = root.querySelector('[data-search-scrim]:popover-open');
    return { open: app.querySelector('m-search')!.hasAttribute('open'), at: (field.top + field.height / 2 - box.top) / (box.width / (app as HTMLElement).offsetWidth), window: scrim ? getComputedStyle(scrim, '::backdrop').backgroundColor : 'none' };
  };
  const apps = page.locator('.property-search-frame');
  for (let n = 0; n < await apps.count(); n++) {
    const app = apps.nth(n), name = `Search ${n + 1}`;
    await app.evaluate(node => node.closest('.playground')!.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(300);
    // Some are shown open: their back arrow closes them.
    if ((await app.evaluate(read)).open) { await app.locator('m-search button').first().click(); await page.waitForTimeout(300); }
    const closed = await app.evaluate(read);
    await app.locator('m-search input').click();
    await page.waitForTimeout(400);
    const open = await app.evaluate(read);
    if (closed.open || !open.open) problems.push(`${name} does not ${closed.open ? 'close' : 'open'}`);
    if (Math.abs(open.at - closed.at) > 1) problems.push(`${name} moves ${(open.at - closed.at).toFixed(1)}px down as it opens`);
    if (!/^none$|, 0\)$|\/ 0\)$/.test(open.window)) problems.push(`${name} dims the whole window: ${open.window}`);
    await page.keyboard.press('Escape');
  }
  // One follows its device, as material's does a window: full screen on a phone, docked on a tablet.
  const app = page.locator('[data-search-adaptive]'), stage = page.locator('.device-stage', { has: app });
  for (const [kind, mode] of [['phone', 'fullscreen'], ['tablet', 'docked']] as const) {
    if (kind === 'tablet') await stage.locator('.device-stage__devices button').nth(1).evaluate((node: HTMLElement) => node.click());
    await page.waitForTimeout(400);
    const shown = await app.locator('m-search').getAttribute('view-mode');
    if (shown !== mode) problems.push(`The search on a ${kind} opens ${shown}, not ${mode}`);
  }
}

/** A change of mode moves every colour of a device together: none of its parts fades at a pace of its own. */
async function checkMode(page: Page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(new URL('/components/app-bar/', base).href, { waitUntil: 'networkidle' });
  for (const [name, button] of [['example', page.locator('.component-hero .playground__tool--mode')], ['site', page.locator('#theme-toggle')]] as const) {
    const alone = await button.evaluate(async (node: HTMLElement) => {
      const root = document.documentElement, found = new Set<string>();
      node.click();
      for (const start = performance.now(); performance.now() - start < 600;) {
        await new Promise(requestAnimationFrame);
        const roots: (Document | ShadowRoot)[] = [document];
        for (let i = 0; i < roots.length; i++) for (const element of roots[i]!.querySelectorAll('*')) if (element.shadowRoot) roots.push(element.shadowRoot);
        for (const animation of roots.flatMap(each => each.getAnimations())) {
          const property = (animation as CSSTransition).transitionProperty, target = (animation.effect as KeyframeEffect).target;
          if (/color|background|fill/.test(property ?? '') && root.contains(target?.getRootNode() instanceof ShadowRoot ? (target.getRootNode() as ShadowRoot).host : target)) found.add(`${target?.getAttribute('class')} ${property}`);
        }
      }
      return [...found];
    });
    if (alone.length) problems.push(`The ${name}'s mode button leaves colours that change on their own: ${alone.slice(0, 5).join(', ')}`);
  }
  if (await page.locator('html').getAttribute('data-theme-mode') !== 'dark') problems.push('The site\'s mode button does not change its mode');
}

const browser = await chromium.launch({ headless: true });
try {
  await Promise.all([checkResize, checkMenus, checkScale, checkLines, checkFocus, checkFill, checkSearch, checkMode].map(async check => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await check(page).catch(error => problems.push(`${check.name}: ${String(error).split('\n').slice(0, 4).join(' ')}`));
    await context.close();
  }));
  for (const { width, scheme } of SETTINGS) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: scheme });
    const page = await context.newPage();
    for (const path of PAGES) {
      await page.goto(new URL(path, base).href, { waitUntil: 'networkidle' });
      await page.locator(FRAME).first().waitFor();
      await page.waitForFunction(() => [...document.querySelectorAll('.playground')].every(block => block.hasAttribute('data-playground-fitted')), undefined, { timeout: 15000 }).catch(() => {});
      const frames = await framesOf(page);
      if (!frames.some(frame => frame.phone)) problems.push(`${path} at ${width}px shows no phone frame`);
      for (const [at, frame] of frames.entries()) {
        const where = `${path} at ${width}px ${scheme}, frame ${at + 1} (${frame.name})`;
        // Zoom rounds the laid-out width by a pixel or three.
        if (frame.phone && Math.abs(frame.width - frame.wanted) > 4) problems.push(`${where}: its screen is ${frame.width}px wide, not a ${frame.wanted}px compact window`);
        if (frame.cut.length) problems.push(`${where}: the frame cuts ${frame.cut.join(', ')}`);
        if (!frame.statusApart) problems.push(`${where}: its status bar's time runs into its icons`);
        if (frame.zoom > 1.01) problems.push(`${where}: zoomed in (${frame.zoom.toFixed(2)}), not out`);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.stop(true);
}
if (problems.length) {
  console.error(`Device frames: ${problems.length} problems\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`Device frames checked: ${PAGES.length} pages, ${SETTINGS.length} settings; each phone a whole window at its own width, nothing cut; a stage fills its block, keeps its device and shows its menus whole, and its app keeps the focus.`);
