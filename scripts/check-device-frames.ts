// A phone's frame is a real compact window, zoomed whole to its place (the owner, 2026-12-24; component-pages.css):
// its screen is 412 CSS pixels wide, its status bar lays out time and icons apart, and nothing in it is cut by the
// frame. Content a pane or list inside the screen clips or scrolls is its own (a feed's next cards), not the frame's.
// A device stage's phone (styles/device-stage.css) is held to the same, at its own model's width.
// Checked on the pages that show such phones, wide and narrow, light and dark.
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

const browser = await chromium.launch({ headless: true });
try {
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
console.log(`Device frames checked: ${PAGES.length} pages, ${SETTINGS.length} settings; each phone a whole window at its own width, nothing cut.`);
