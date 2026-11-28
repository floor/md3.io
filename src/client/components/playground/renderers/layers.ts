// A playground's layers view (the owner, 2026-11-28): each component turned a quarter turn, one by one, in its own
// place; the cards around them stay as they are. A turned component is seen from the side, precisely: each layer
// it draws (a container, a shape, an icon…) is a straight vertical bar, from the back to the front, at its
// elevation, in its colour, the whole stack centred where the component stands.
//
// It shows the reality, live: while shown, every bar is measured again each frame, so a layer that moves or
// morphs (a loading indicator's shape) has a bar that follows it. A canvas is measured by what it has drawn: the
// rows its pixels cover. Nothing is projected, so nothing curves. It switches at once, and back.

export interface LayersOptions {
  /** How far each layer stands in front of the one behind it, in CSS pixels (default 10). */
  step?: number;
  /** Every bar's thickness, in CSS pixels (default 6). */
  thickness?: number;
  /** At most this many layers per component (default 5). */
  depth?: number;
}

export interface LayersHandle {
  setSide(side: boolean): Promise<void>;
  isSide(): boolean;
  destroy(): void;
}

/** Where a layer is now, top to bottom in page pixels, and its colour; null when it draws nothing at the moment. */
type Measure = () => { top: number; height: number; color: string } | null;

const transparent = (color: string) => !color || color === 'transparent' || /rgba?\([^)]*,\s*0\)$/.test(color) || /\/\s*0\)$/.test(color);
const visible = (element: Element) => { const rect = element.getBoundingClientRect(); return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== 'hidden'; };

/** The components in a card: its custom elements, each once (one inside another turns with it). */
function componentsIn(card: Element): HTMLElement[] {
  const all = [...card.querySelectorAll<HTMLElement>('*')].filter(element => element.localName.includes('-') && visible(element));
  return all.filter(element => !all.some(other => other !== element && other.contains(element)));
}

/** A canvas's drawn rows, from its pixels, mapped to the page; its colour, the first drawn pixel's. */
function canvasMeasure(canvas: HTMLCanvasElement): Measure {
  let context: CanvasRenderingContext2D | null = null;
  try { context = canvas.getContext('2d', { willReadFrequently: true }); } catch { context = null; }
  return () => {
    const rect = canvas.getBoundingClientRect();
    if (!context || !canvas.width || !canvas.height) return { top: rect.top, height: rect.height, color: 'currentColor' };
    let data: Uint8ClampedArray;
    try { data = context.getImageData(0, 0, canvas.width, canvas.height).data; } catch { return { top: rect.top, height: rect.height, color: 'currentColor' }; }
    let first = -1, last = -1, color = '';
    for (let row = 0; row < canvas.height; row++) {
      const start = row * canvas.width * 4;
      for (let index = start + 3; index < start + canvas.width * 4; index += 4) {
        if (data[index]! > 24) {
          if (first < 0) { first = row; color = `rgb(${data[index - 3]}, ${data[index - 2]}, ${data[index - 1]})`; }
          last = row;
          break;
        }
      }
    }
    if (first < 0) return null;
    const scale = rect.height / canvas.height;
    return { top: rect.top + first * scale, height: (last - first + 1) * scale, color };
  };
}

/** A component's layers from the back: what draws (a background, an image, an SVG, a canvas), in document order
 *  through its shadow root; the same box twice counts once. */
function layersOf(component: HTMLElement, limit: number): Measure[] {
  const found: Measure[] = [];
  const seen = new Set<string>();
  const walk = (root: Element | ShadowRoot) => {
    for (const element of root.children) {
      if (found.length >= limit) return;
      if (visible(element)) {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        const key = [rect.top, rect.left, rect.width, rect.height].map(Math.round).join() + element.localName;
        if (!seen.has(key)) {
          if (element instanceof HTMLCanvasElement) { seen.add(key); found.push(canvasMeasure(element)); }
          else if (!transparent(style.backgroundColor) || /^(svg|img)$/.test(element.localName)) {
            seen.add(key);
            found.push(() => {
              const now = element.getBoundingClientRect();
              const color = getComputedStyle(element).backgroundColor;
              return { top: now.top, height: now.height, color: transparent(color) ? getComputedStyle(element).color : color };
            });
          }
        }
      }
      if (element.shadowRoot) walk(element.shadowRoot);
      walk(element);
    }
  };
  if (component.shadowRoot) walk(component.shadowRoot);
  walk(component);
  return found;
}

export function mountLayers(stage: HTMLElement, options: LayersOptions = {}): LayersHandle {
  const step = options.step ?? 10;
  const thickness = options.thickness ?? 6;
  const limit = options.depth ?? 5;
  let overlay: HTMLElement | null = null;
  let turned: HTMLElement[] = [];
  let frame = 0;
  let side = false;
  let bars: { element: HTMLElement; component: HTMLElement; measure: Measure; index: number; count: number }[] = [];

  const update = () => {
    frame = 0;
    if (!overlay) return;
    const box = stage.getBoundingClientRect();
    for (const bar of bars) {
      const now = bar.measure();
      if (!now || now.height < 1) { bar.element.style.display = 'none'; continue; }
      const rect = bar.component.getBoundingClientRect();
      // The stack centred where the component stands: the back at the right, each layer one step in front.
      const x = rect.left - box.left + rect.width / 2 + ((bar.count - 1) * step) / 2 - bar.index * step;
      Object.assign(bar.element.style, { display: '', left: `${x - thickness / 2}px`, top: `${now.top - box.top}px`, height: `${now.height}px`, background: now.color });
    }
    frame = requestAnimationFrame(update);
  };

  const show = () => {
    overlay = document.createElement('div');
    overlay.className = 'playground__layers';
    overlay.setAttribute('aria-hidden', 'true');
    turned = [...stage.querySelectorAll<HTMLElement>('[data-scene-item]')].flatMap(item => (item.firstElementChild ? componentsIn(item.firstElementChild) : []));
    bars = turned.flatMap(component => {
      const layers = layersOf(component, limit);
      return layers.map((measure, index) => {
        const element = document.createElement('span');
        element.className = 'playground__layer';
        element.style.width = `${thickness}px`;
        overlay!.append(element);
        return { element, component, measure, index, count: layers.length };
      });
    });
    stage.append(overlay);
    stage.classList.add('is-layers');
    // The turned components give way to their side view, out of reach; they keep running, so the bars follow them.
    for (const component of turned) { component.style.opacity = '0'; component.inert = true; }
    update();
  };

  const hide = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    overlay?.remove();
    overlay = null;
    bars = [];
    stage.classList.remove('is-layers');
    for (const component of turned) { component.style.opacity = ''; component.inert = false; }
    turned = [];
  };

  return {
    async setSide(next: boolean) {
      side = next;
      if (next && !overlay) show();
      else if (!next && overlay) hide();
    },
    isSide: () => side,
    destroy: hide,
  };
}
