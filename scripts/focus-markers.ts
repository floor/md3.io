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

export async function focusGeometry(stage: Locator): Promise<string[]> {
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
    const geometry = markers.map(marker => ({ marker, box: boxOf(marker) }));
    const stage = boxOf(element);
    const scrollScale = stage.width / element.clientWidth;
    const left = stage.left - element.scrollLeft * scrollScale;
    const right = left + element.scrollWidth * scrollScale;
    const scrolls = ['auto', 'scroll'].includes(getComputedStyle(element).overflowX);
    for (const figure of figures.filter(node => node.hasAttribute('data-marks-side-leaders'))) {
      const frame = boxOf(figure);
      const path = figure.querySelector('.marks__leaders path');
      if (path) {
        const bounds = boxOf(path);
        if (bounds.left < frame.left - 1 || bounds.right > frame.right + 1) messages.push('a side leader is cut off by its figure');
      }
    }
    const rows = new Map<number, number>();
    for (const [index, { marker, box }] of geometry.entries()) {
      const figure = figures[Number(marker.dataset.marksValue)];
      if (!figure) { messages.push('marker has no figure'); continue; }
      const variant = figure.querySelector('figcaption')?.textContent?.trim() ?? '';
      const name = `${variant} #${marker.textContent}`;
      const covered = [...new Set(obstacles.filter(item => overlap(box, item.box)).map(item => item.name))];
      if (covered.length) messages.push(`${name} overlaps content: ${covered.map(text => JSON.stringify(text.slice(0, 60))).join(', ')}`);
      if (geometry.slice(index + 1).some(other => overlap(box, other.box))) messages.push(`${name} overlaps another marker`);

      const children = [...figure.children].filter(child => !child.matches('figcaption, .marks__layer'));
      const top = Math.min(...children.map(boxOf).filter(visibleBox).map(rect => rect.top));
      if (box.bottom > top - 1) messages.push(`${name} is below the space above its component`);
      const frame = boxOf(figure);
      const row = Math.round(frame.top);
      const established = rows.get(row);
      if (established !== undefined && Math.abs(established - box.top) > 1) messages.push(`${name} does not share the row's marker line`);
      rows.set(row, box.top);
      if (box.top < stage.top || box.left < frame.left - 0.5 || box.right > frame.right + 0.5) messages.push(`${name} falls outside its figure's marker space`);
      if (scrolls && (box.left < left - 1 || box.right > right + 1)) messages.push(`${name} cannot be reached by scrolling its stage`);
    }
    return messages;
  });
}

export async function auditFocus(
  page: Page, base: URL, slug: string, figures: readonly AccessibilityFigure[], capture: boolean,
  report: (width: number, mode: string, issues: string[]) => void,
): Promise<void> {
  const output = resolve(import.meta.dir, '../analysis/browser/focus-markers');
  if (capture) await mkdir(output, { recursive: true });
  const url = new URL(`components/${slug}/accessibility/`, base);
  const views = [1440, 390].flatMap(width => (['light', 'dark'] as const).map(mode => ({ width, mode, zoom: 1 })));
  if (!capture) views.push({ width: 390, mode: 'light', zoom: 2 });
  for (const { width, mode, zoom } of views) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: mode });
    await page.goto(url.href);
    await page.evaluate(() => document.fonts.ready);
    if (zoom !== 1) await page.evaluate(scale => { document.documentElement.style.zoom = String(scale); }, zoom);
    const stage = await focusFigure(page, figures);
    // Let lazy controls draw and the focus layer follow their final boxes.
    await page.waitForTimeout(300);
    report(width, zoom === 1 ? mode : `${mode}, 200% zoom`, await focusGeometry(stage));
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
