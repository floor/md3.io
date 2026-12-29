// The carousel page's phone screens (its header, At a glance) are shown at their first paint as they are once their
// scripts run (the owner, 2026-12-17: the header's stage showed empty, then its photos moved on load). With the
// page's scripts held: each screen's carousel is visible and its items have their final sizes, which the server lays
// out at the width written on the element; let through, nothing moves. A fluid carousel, whose width the server
// cannot know, is material's (floor/material#955) and is not measured here. Each fills its screen, so its own 16dp
// padding is all that stands beside its first photo (the owner, 2026-12-21).
import { chromium } from 'playwright';
import { handleRequest } from '../server';

const PATH = '/components/carousel/';
const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const base = server.url.href.replace(/\/$/, '');
const browser = await chromium.launch();
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }

type Screen = { visible: boolean; width: number; items: number[] };

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route(/\/dist\/.*\.js(?:\?|$)/, async route => { await held; await route.continue().catch(() => {}); });
  await page.goto(`${base}${PATH}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.readyState !== 'loading');
  await page.waitForFunction(() => {
    const roots: (Document | ShadowRoot)[] = [document, ...[...document.querySelectorAll('*')].flatMap(element => element.shadowRoot ? [element.shadowRoot] : [])];
    return roots.every(root => [...root.querySelectorAll('link[rel="stylesheet"]')].every(link => (link as HTMLLinkElement).sheet));
  }, undefined, { timeout: 15000 });
  await page.evaluate(() => document.fonts.ready);
  // The page's inline first fit shows a drawn figure once its sheets have loaded (fit.ts, firstFit).
  await page.waitForTimeout(300);

  const measure = () => page.evaluate(() => [...document.querySelectorAll('.property-app--carousel m-carousel')].map(element => {
    let visible = true;
    for (let node: Element | null = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.visibility === 'hidden' || style.opacity === '0' || style.display === 'none') visible = false;
    }
    const items = [...(element.shadowRoot?.querySelectorAll('[part~="item"]') ?? [])]
      .map(item => item.getBoundingClientRect())
      .filter(box => box.width > 0 && getComputedStyle(element).visibility !== 'hidden')
      .slice(0, 4).map(box => Math.round(box.width));
    return { visible, width: Math.round(element.getBoundingClientRect().width), items };
  })) as Promise<Screen[]>;

  const before = await measure();
  assert(before.length === 2, `${PATH}: ${before.length} phone screens with a carousel, expected the header's and At a glance's`);
  before.forEach((screen, i) => assert(screen.visible && screen.items.length > 1, `${PATH}: screen #${i + 1} is not shown, drawn, before its script: ${JSON.stringify(screen)}`));
  assert(await page.evaluate(() => !customElements.get('m-carousel')), `${PATH}: m-carousel was defined while its script was held`);

  release();
  await page.evaluate(() => customElements.whenDefined('m-carousel'));
  await page.waitForTimeout(800);
  const after = await measure();
  before.forEach((screen, i) => {
    const now = after[i]!;
    assert(now.visible && now.width === screen.width, `${PATH}: screen #${i + 1} changed on upgrade: ${JSON.stringify(screen)} → ${JSON.stringify(now)}`);
    screen.items.forEach((width, k) => assert(Math.abs(width - (now.items[k] ?? 0)) <= 1,
      `${PATH}: screen #${i + 1}'s item ${k + 1} is ${width}px drawn, ${now.items[k]}px once upgraded: ${JSON.stringify(screen.items)} → ${JSON.stringify(now.items)}`));
  });
  const edges = await page.evaluate(() => [...document.querySelectorAll('.property-app--carousel m-carousel')].map(element => {
    const screen = element.closest('.property-app--carousel')!.getBoundingClientRect(), own = element.getBoundingClientRect(), zoom = own.width / (element as HTMLElement).offsetWidth;
    const first = Math.min(...[...element.shadowRoot!.querySelectorAll('[part~="item"]')].map(item => item.getBoundingClientRect()).filter(box => box.width > 0 && box.right > own.left + 16 * zoom + 1).map(box => box.left));
    return { left: (own.left - screen.left) / zoom, right: (screen.right - own.right) / zoom, photo: (first - screen.left) / zoom };
  }));
  edges.forEach((edge, i) => assert(Math.abs(edge.left) < 1 && Math.abs(edge.right) < 1 && Math.abs(edge.photo - 16) < 1.5,
    `${PATH}: screen #${i + 1}'s carousel does not fill it, its first photo 16px in: ${JSON.stringify(edge)}`));
  assert(!errors.length, `${PATH}: page errors: ${errors.join('; ')}`);
  console.log(`check-carousel-first-paint: ${before.length} phone screens shown at first paint, items ${before.map(screen => screen.items.join('/')).join(' and ')}, unchanged on upgrade`);
} finally {
  await browser.close();
  server.stop(true);
}
