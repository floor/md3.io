import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Locator, Page } from 'playwright';
import type { AccessibilityFigure } from '../src/server/accessibility';

const FOCUS = '[data-marks="focus"]';
const MARK = '.marks__number';

export async function focusFigure(page: Page, figures: readonly AccessibilityFigure[]): Promise<Locator> {
  const stage = page.locator(FOCUS);
  await stage.scrollIntoViewIfNeeded();
  await page.waitForFunction(({ selector, count }) => document.querySelectorAll(selector).length === count,
    { selector: `${FOCUS} ${MARK}`, count: figures.reduce((total, figure) => total + figure.stops, 0) });
  return stage;
}

async function readFocus(stage: Locator) {
  return stage.evaluate(element => {
    const figures = [...element.querySelectorAll<HTMLElement>('.marks__value')];
    const markers = [...element.querySelectorAll<HTMLElement>('.marks__number')];
    const boxOf = (node: Element) => node.getBoundingClientRect();
    const visibleBox = (box: DOMRect) => box.width > 0 && box.height > 0;
    const overlap = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5
      && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
    const obstacles: { box: DOMRect; name: string }[] = [];
    const controls = 'button, a[href], input, select, textarea, [role="button"], [role="checkbox"], [role="combobox"], [role="menuitem"], [role="option"], [role="radio"], [role="slider"], [role="spinbutton"], [role="switch"], [role="tab"], [role="textbox"]';
    const visit = (node: Node) => {
      if (node instanceof Element) {
        if (node.matches('.marks__layer, svg, style, script, template, [hidden]')) return;
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility !== 'visible' || style.opacity === '0') return;
        if (node.matches(controls)) {
          const box = boxOf(node);
          if (visibleBox(box)) obstacles.push({ box, name: node.getAttribute('aria-label') || node.textContent?.trim() || node.localName });
        }
        const slotted = node instanceof HTMLSlotElement ? node.assignedNodes({ flatten: true }) : [];
        const children = slotted.length ? slotted : (node.shadowRoot ?? node).childNodes;
        for (const child of children) visit(child);
      } else if (node instanceof Text && node.data.trim()) {
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const box of range.getClientRects()) if (visibleBox(box)) obstacles.push({ box, name: node.data.trim() });
      }
    };
    for (const figure of figures) visit(figure);

    const messages: string[] = [];
    const unsafe = new Set<number>();
    const geometry = markers.map(marker => ({ marker, box: boxOf(marker) }));
    const stage = boxOf(element);
    const scrollScale = stage.width / element.clientWidth;
    const left = stage.left - element.scrollLeft * scrollScale;
    const right = left + element.scrollWidth * scrollScale;
    const scrolls = ['auto', 'scroll'].includes(getComputedStyle(element).overflowX);
    if (element.querySelector('.marks__leaders path')) messages.push('leaders must be single straight lines');
    for (const line of element.querySelectorAll('.marks__leaders line')) {
      const box = boxOf(line);
      const stroke = new DOMRect(box.left - (box.width ? 0 : 0.5), box.top - (box.height ? 0 : 0.5), box.width || 1, box.height || 1);
      const hit = obstacles.find(item => overlap(stroke, item.box));
      if (hit) messages.push(`a leader crosses ${JSON.stringify(hit.name)}`);
    }
    const poses: number[][][] = figures.map(() => []);
    const zoom = stage.width / parseFloat(getComputedStyle(element).width) || 1;
    for (const [index, { marker, box }] of geometry.entries()) {
      const at = Number(marker.dataset.marksValue);
      const figure = figures[at];
      if (!figure) { messages.push('marker has no figure'); continue; }
      const issue = (what: string) => { unsafe.add(at); messages.push(`${name} ${what}`); };
      const variant = figure.querySelector('figcaption')?.textContent?.trim() ?? '';
      const name = `${variant} #${marker.textContent}`;
      const covered = [...new Set(obstacles.filter(item => overlap(box, item.box)).map(item => item.name))];
      if (covered.length) issue(`overlaps content: ${covered.map(text => JSON.stringify(text.slice(0, 60))).join(', ')}`);
      const next = geometry.slice(index + 1);
      for (const other of next.filter(other => overlap(box, other.box))) {
        unsafe.add(Number(other.marker.dataset.marksValue));
        issue('overlaps another marker');
      }
      const direction = getComputedStyle(figure).direction === 'rtl' ? -1 : 1;
      const reversed = next.some(other => other.marker.dataset.marksValue === marker.dataset.marksValue
        && Number(other.marker.textContent) > Number(marker.textContent)
        && Math.abs(box.top - other.box.top) < 12 * zoom && (other.box.left - box.left) * direction < 0);
      if (reversed) issue('is out of reading order');
      if (box.top < stage.top - 1 || box.bottom > stage.bottom + 1) issue('falls outside its stage vertically');
      if (scrolls && (box.left < left - 1 || box.right > right + 1)) issue('cannot be reached by scrolling its stage');
      const scene = boxOf([...figure.children].find(child => !child.matches('figcaption, .marks__layer')) ?? figure);
      poses[at]!.push([Number(marker.textContent), (box.left - scene.left) / zoom, (box.top - scene.top) / zoom]);
    }
    return { messages, unsafe: [...unsafe], poses };
  });
}

export async function focusGeometry(stage: Locator): Promise<string[]> {
  return (await readFocus(stage)).messages;
}

export async function auditFocus(
  page: Page, base: URL, slug: string, figures: readonly AccessibilityFigure[], capture: boolean,
  report: (width: number, mode: string, issues: string[]) => void,
): Promise<void> {
  const output = resolve(import.meta.dir, '../analysis/browser/focus-markers');
  if (capture) await mkdir(output, { recursive: true });
  const url = new URL(`components/${slug}/accessibility/`, base);
  const baseline = process.env.CHECK_FOCUS_BASELINE_URL;
  const views = [1440, 390].flatMap(width => (['light', 'dark'] as const).map(mode => ({ width, mode, zoom: 1 })));
  if (!capture) views.push({ width: 390, mode: 'light', zoom: 2 });
  for (const { width, mode, zoom } of views) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: mode });
    const load = async (location: URL) => {
      await page.goto(location.href);
      await page.evaluate(() => document.fonts.ready);
      if (zoom !== 1) await page.evaluate(scale => { document.documentElement.style.zoom = String(scale); }, zoom);
      const stage = await focusFigure(page, figures);
      // Let lazy controls draw and the focus layer follow their final boxes.
      await page.waitForTimeout(300);
      return stage;
    };
    const before = baseline ? await readFocus(await load(new URL(url.pathname, baseline))) : undefined;
    const stage = await load(url);
    const { messages, poses } = await readFocus(stage);
    // At 200% the legacy ruler used CSS pixels as viewport pixels. Compare the original layouts at their authored scale.
    if (before && zoom === 1) for (const [at, original] of before.poses.entries()) {
      if (before.unsafe.includes(at)) continue;
      const current = poses[at]!;
      for (const [number, x, y] of original) {
        const point = current.find(mark => mark[0] === number);
        if (!point || Math.abs(point[1]! - x!) > 0.75 || Math.abs(point[2]! - y!) > 0.75) messages.push(`figure ${at + 1}, #${number} moved from a clear original position`);
      }
    }
    report(width, zoom === 1 ? mode : `${mode}, 200% zoom`, messages);
    if (capture) {
      const screenshot = (suffix = '') => stage.screenshot({
        path: `${output}/${slug}-${width}-${mode}${suffix}.png`,
        animations: 'disabled',
        // The crop shows the whole figure, including when a sticky tab bar would sit in front of it.
        style: '.header, .navigation-tabs, #site-primary-bar { visibility: hidden !important; }',
      });
      await screenshot();
      const scrolled = await stage.evaluate(element => {
        const start = element.scrollLeft;
        element.scrollLeft = element.scrollWidth;
        return element.scrollLeft > start;
      });
      if (scrolled) await screenshot('-end');
    }
  }
}
