// From 1600px a page's section drawer is docked beside the rail on arrival. The server sends it drawn, so it shows in
// the first frame, before any script, and the script's drawer takes its place without moving (the owner, 2026-12-17:
// the drawer showed late on reload). Narrower, it stays closed until the rail opens it.
import { chromium, type Page } from 'playwright';
import { handleRequest } from '../server';

const PAGES = [
  { path: '/components/scroll-fields/', current: 'Scroll fields' },
  { path: '/develop/', current: null },
];

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const base = server.url.href.replace(/\/$/, '');
const browser = await chromium.launch();
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }

/** The page parsed and styled, its scripts held: what a reader sees before any script. */
async function heldPage(width: number, path: string): Promise<{ page: Page; release: () => void }> {
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/dist\/.*\.js(?:\?|$)/, async route => { await held; await route.continue().catch(() => {}); });
  await page.goto(`${base}${path}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.readyState !== 'loading');
  await page.waitForFunction(() => {
    const roots: (Document | ShadowRoot)[] = [document, ...[...document.querySelectorAll('*')].flatMap(element => element.shadowRoot ? [element.shadowRoot] : [])];
    return roots.every(root => [...root.querySelectorAll('link[rel="stylesheet"]')].every(link => (link as HTMLLinkElement).sheet));
  }, undefined, { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  return { page, release };
}

const drawerState = (page: Page) => page.evaluate(() => {
  const panel = document.querySelector<HTMLElement>('.site-rail-drawer');
  const drawer = panel?.querySelector('m-drawer');
  if (!panel || !drawer) return null;
  const box = panel.getBoundingClientRect(), main = document.querySelector('.layout-main')!.getBoundingClientRect();
  const current = drawer.shadowRoot?.querySelector('[aria-current="page"]')?.textContent?.trim() ?? null;
  return {
    visible: getComputedStyle(panel).visibility === 'visible', drawn: !!drawer.shadowRoot, drawers: panel.querySelectorAll('m-drawer').length,
    left: Math.round(box.left), top: Math.round(box.top), width: Math.round(box.width), right: Math.round(box.right), mainLeft: Math.round(main.left), current,
  };
});

try {
  for (const { path, current } of PAGES) {
    // Docked: there before the script, beside the page, then the same once the script holds it.
    const { page, release } = await heldPage(1920, path);
    // The scripts are held: what is measured is the server's drawer (a missed hold would measure the script's).
    assert(await page.evaluate(() => !!document.querySelector('.site-rail-drawer[data-arrival]') && !customElements.get('m-drawer')), `${path}: the scripts ran while held: nothing here is the server's drawer`);
    const before = await drawerState(page);
    assert(before?.visible && before.drawn && before.width > 0, `${path} at 1920px: the docked drawer is not drawn before its script: ${JSON.stringify(before)}`);
    assert(before.mainLeft >= before.right - 1, `${path} at 1920px: the page sits under the drawer: ${JSON.stringify(before)}`);
    if (current) assert(before.current === current, `${path} at 1920px: the current row is ${before.current}, want ${current}`);
    release();
    await page.waitForFunction(() => { const panel = document.querySelector('.site-rail-drawer'); return panel?.hasAttribute('data-open') && !panel.hasAttribute('data-arrival'); }, undefined, { timeout: 15000 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const after = await drawerState(page);
    assert(after?.visible && after.drawers === 1, `${path} at 1920px: after the script: ${JSON.stringify(after)}`);
    for (const key of ['left', 'top', 'width', 'mainLeft'] as const) assert(Math.abs(after[key] - before[key]) <= 1, `${path} at 1920px: the drawer moves on upgrade (${key}): ${JSON.stringify(before)} → ${JSON.stringify(after)}`);
    if (current) assert(after.current === current, `${path} at 1920px: after the script, the current row is ${after.current}`);
    await page.close();

    // Narrower, nothing docks: the drawer stays closed before and after the script.
    const narrow = await heldPage(1280, path);
    const closed = await drawerState(narrow.page);
    assert(!closed?.visible, `${path} at 1280px: the drawer shows before its script: ${JSON.stringify(closed)}`);
    narrow.release();
    await narrow.page.waitForFunction(() => !document.querySelector('.site-rail-drawer')?.hasAttribute('data-arrival'), undefined, { timeout: 15000 });
    assert(!(await drawerState(narrow.page))?.visible, `${path} at 1280px: the drawer shows after its script`);
    await narrow.page.close();
    console.log(`check-docked-drawer: ${path}: docked and drawn before its script at 1920px, unmoved after; closed at 1280px`);
  }
} finally {
  await browser.close();
  server.stop(true);
}
