// Elements the server draws (src/server/server-render.ts) keep their box and their value when their script upgrades
// them (the owner, 2026-12-17: scroll fields served drawn, no glitch on load). The page's scripts are held until the
// drawn page is measured, then let through; each element is measured again once it is defined.
import { chromium } from 'playwright';
import { handleRequest } from '../server';

const PAGES: { path: string; tag: string }[] = [{ path: '/components/scroll-fields/', tag: 'm-scroll-field' }];

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const base = server.url.href.replace(/\/$/, '');
const browser = await chromium.launch();
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }

// The host's box, and inside it the container and the active value's label: a wheel that jumps or a pitch that
// changes on upgrade moves those even when the host keeps its size.
type Box = { drawn: boolean; width: number; height: number; left: number; top: number; value: string; containerTop: number; containerHeight: number; valueTop: number; valueLeft: number; valueHeight: number; classes: string };

try {
  for (const { path, tag } of PAGES) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    await page.route(/\/dist\/.*\.js(?:\?|$)/, async route => { await held; await route.continue().catch(() => {}); });
    // DOMContentLoaded waits for the module scripts held here: the page is parsed when readyState leaves loading;
    // it is drawn once its stylesheets, the shadow roots' too, and its fonts have loaded.
    await page.goto(`${base}${path}`, { waitUntil: 'commit' });
    await page.waitForFunction(() => document.readyState !== 'loading');
    await page.waitForFunction(() => {
      const roots: (Document | ShadowRoot)[] = [document, ...[...document.querySelectorAll('*')].flatMap(element => element.shadowRoot ? [element.shadowRoot] : [])];
      return roots.every(root => [...root.querySelectorAll('link[rel="stylesheet"]')].every(link => (link as HTMLLinkElement).sheet));
    }, undefined, { timeout: 15000 });
    await page.evaluate(() => document.fonts.ready);
    // One in a closed part (the alert's date) has no size: the part is opened, and it is held to the same.
    await page.evaluate((name: string) => { for (const element of document.querySelectorAll(name)) for (let part = element.closest<HTMLElement>('[hidden]'); part; part = part.parentElement!.closest<HTMLElement>('[hidden]')) part.hidden = false; }, tag);
    const measure = () => page.evaluate((name: string) => [...document.querySelectorAll(name)].map(element => {
      const box = element.getBoundingClientRect();
      const selected = element.shadowRoot?.querySelector('[part="item"][data-selected] [part="label"]');
      const container = element.shadowRoot?.querySelector('[part="container"]')?.getBoundingClientRect();
      const label = selected?.getBoundingClientRect();
      const block = element.shadowRoot?.querySelector('[part="scroll-field"]');
      return {
        drawn: !!element.shadowRoot, width: Math.round(box.width), height: Math.round(box.height), left: Math.round(box.left), top: Math.round(box.top + scrollY), value: selected?.textContent ?? '',
        containerTop: Math.round((container?.top ?? 0) + scrollY), containerHeight: Math.round(container?.height ?? 0),
        valueTop: Math.round((label?.top ?? 0) + scrollY), valueLeft: Math.round(label?.left ?? 0), valueHeight: Math.round(label?.height ?? 0),
        // Its state classes (size, sizing, mode, error), in order.
        classes: [...(block?.classList ?? [])].filter(name => /--/.test(name)).sort().join(' '),
      };
    }), tag) as Promise<Box[]>;

    const before = await measure();
    assert(before.length > 0, `${path}: no ${tag}`);
    before.forEach((box, i) => assert(box.drawn && box.width > 0 && box.height > 0 && box.value, `${path}: ${tag} #${i + 1} is not drawn before its script: ${JSON.stringify(box)}`));
    assert(await page.evaluate((name: string) => !customElements.get(name), tag), `${path}: ${tag} was defined while its script was held`);

    release();
    await page.evaluate((name: string) => customElements.whenDefined(name), tag);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const after = await measure();
    assert(after.length === before.length, `${path}: ${before.length} ${tag} before, ${after.length} after`);
    const moved = before.flatMap((box, i) => {
      const next = after[i]!;
      const off = (['width', 'height', 'left', 'top', 'containerTop', 'containerHeight', 'valueTop', 'valueLeft', 'valueHeight'] as const).some(key => Math.abs(box[key] - next[key]) > 1)
        || box.value !== next.value || box.classes !== next.classes;
      return off ? [`#${i + 1} ${JSON.stringify(box)} → ${JSON.stringify(next)}`] : [];
    });
    assert(!moved.length, `${path}: ${tag} changes on upgrade:\n${moved.join('\n')}`);
    assert(!errors.length, `${path}: page errors: ${errors.join('; ')}`);
    console.log(`check-ssr-upgrade: ${path}: ${before.length} ${tag} drawn by the server, unchanged on upgrade`);
    await page.close();
  }
} finally {
  await browser.close();
  server.stop(true);
}
