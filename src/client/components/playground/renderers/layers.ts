// A playground's layers view (the owner, 2026-11-28): each component turned a quarter turn, one by one, in its own
// place; the cards around them stay as they are. A turned component is seen from the side, precisely: a straight
// vertical bar as tall as it is, its own layers (container, shape, icon…) as bars in front of it at their
// elevation, each in its colour, all centred where the component stands. Measured from the page as it is; nothing
// is projected, so nothing curves. It switches at once, and back.

export interface LayersOptions {
  /** How far each layer stands in front of the one below, in CSS pixels (default 10). */
  step?: number;
  /** Every bar's thickness, in CSS pixels (default 6). */
  thickness?: number;
  /** At most this many layers drawn per component (default 5). */
  depth?: number;
}

export interface LayersHandle {
  setSide(side: boolean): Promise<void>;
  isSide(): boolean;
  destroy(): void;
}

const transparent = (color: string) => !color || color === 'transparent' || /rgba?\([^)]*,\s*0\)$/.test(color) || /\/\s*0\)$/.test(color);
const visible = (element: Element) => { const rect = element.getBoundingClientRect(); return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== 'hidden'; };

/** The components in a card: its custom elements, each once (one inside another turns with it). */
function componentsIn(card: Element): HTMLElement[] {
  const all = [...card.querySelectorAll<HTMLElement>('*')].filter(element => element.localName.includes('-') && visible(element));
  return all.filter(element => !all.some(other => other !== element && other.contains(element)));
}

/** A component's layers, from the back: what draws a surface (a background, an image, an SVG or a canvas), in
 *  document order through its shadow root; the same box twice counts once. */
function layersOf(component: HTMLElement, limit: number): { rect: DOMRect; color: string }[] {
  const found: { rect: DOMRect; color: string }[] = [];
  const seen = new Set<string>();
  const walk = (root: Element | ShadowRoot) => {
    for (const element of root.children) {
      if (found.length >= limit) return;
      if (!visible(element)) { if (element.shadowRoot) walk(element.shadowRoot); walk(element); continue; }
      const style = getComputedStyle(element);
      const drawn = !transparent(style.backgroundColor) || /^(svg|img|canvas)$/.test(element.localName);
      if (drawn) {
        const rect = element.getBoundingClientRect();
        const key = [rect.top, rect.left, rect.width, rect.height].map(Math.round).join();
        if (!seen.has(key)) {
          seen.add(key);
          found.push({ rect, color: !transparent(style.backgroundColor) ? style.backgroundColor : (style.color || 'currentColor') });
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
  let side = false;

  const draw = () => {
    const box = stage.getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'playground__layers';
    layer.setAttribute('aria-hidden', 'true');
    const bar = (top: number, height: number, x: number, color: string) => {
      if (height < 1) return;
      const element = document.createElement('span');
      element.className = 'playground__layer';
      Object.assign(element.style, { left: `${x - thickness / 2}px`, top: `${top - box.top}px`, width: `${thickness}px`, height: `${height}px`, background: color });
      layer.append(element);
    };
    const components = [...stage.querySelectorAll<HTMLElement>('[data-scene-item]')]
      .flatMap(item => (item.firstElementChild ? componentsIn(item.firstElementChild) : []));
    for (const component of components) {
      const rect = component.getBoundingClientRect();
      const layers = layersOf(component, limit);
      // Centred where the component stands: its base, then its layers in front of it, one step each.
      const centre = rect.left - box.left + rect.width / 2 + (layers.length * step) / 2;
      bar(rect.top, rect.height, centre, layers[0]?.color ?? getComputedStyle(component).color);
      layers.slice(1).forEach((part, index) => bar(part.rect.top, part.rect.height, centre - step * (index + 1), part.color));
    }
    turned = components;
    return layer;
  };

  const setSide = async (next: boolean) => {
    side = next;
    if (next && !overlay) {
      overlay = draw();
      stage.append(overlay);
      stage.classList.add('is-layers');
      // The turned components give way to their side view, out of reach (inert: nothing there takes a click).
      for (const component of turned) { component.style.opacity = '0'; component.inert = true; }
    } else if (!next && overlay) {
      overlay.remove();
      overlay = null;
      stage.classList.remove('is-layers');
      for (const component of turned) { component.style.opacity = ''; component.inert = false; }
      turned = [];
    }
  };

  return {
    setSide,
    isSide: () => side,
    destroy() { void setSide(false); },
  };
}
