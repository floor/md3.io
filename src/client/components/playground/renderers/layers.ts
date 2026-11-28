// A playground's layers view (the owner, 2026-11-28): each item seen from the side, precisely. Every layer is a
// straight vertical bar of one thickness: as tall as the layer is, where it is, at its elevation from the item's
// base (the card at the base, its component in front, the component's parts in front of that), in the layer's own
// colour. Measured from the page as it is, drawn over the item's place; nothing is projected, so nothing curves.
// It switches at once, and back.

export interface LayersOptions {
  /** How far each level stands in front of the one below, in CSS pixels (default 32; the parts half as far). */
  step?: number;
  /** Every bar's thickness, in CSS pixels (default 6). */
  thickness?: number;
}

export interface LayersHandle {
  setSide(side: boolean): Promise<void>;
  isSide(): boolean;
  destroy(): void;
}

const transparent = (color: string) => !color || color === 'transparent' || /rgba?\([^)]*,\s*0\)$/.test(color) || /\/\s*0\)$/.test(color);

/** A layer's colour: its own background, or the first visible one inside it (a component's shadow parts). */
function colourOf(element: Element): string {
  const own = getComputedStyle(element).backgroundColor;
  if (!transparent(own)) return own;
  const inside = [...(element.shadowRoot?.querySelectorAll('*') ?? []), ...element.querySelectorAll('*')];
  for (const part of inside) {
    const color = getComputedStyle(part).backgroundColor;
    if (!transparent(color)) return color;
  }
  return getComputedStyle(element).color;
}

export function mountLayers(stage: HTMLElement, options: LayersOptions = {}): LayersHandle {
  const step = options.step ?? 32;
  const thickness = options.thickness ?? 6;
  const items = [...stage.querySelectorAll<HTMLElement>('[data-scene-item]')];
  let overlay: HTMLElement | null = null;
  let side = false;

  const draw = () => {
    const box = stage.getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'playground__layers';
    layer.setAttribute('aria-hidden', 'true');
    const bar = (rect: DOMRect, x: number, color: string) => {
      if (rect.height < 1) return;
      const element = document.createElement('span');
      element.className = 'playground__layer';
      Object.assign(element.style, { left: `${x - thickness / 2}px`, top: `${rect.top - box.top}px`, width: `${thickness}px`, height: `${rect.height}px`, background: color });
      layer.append(element);
    };
    for (const item of items) {
      const card = item.firstElementChild as HTMLElement | null;
      if (!card) continue;
      const cardRect = card.getBoundingClientRect();
      const levels = [...card.children].filter(child => child.getBoundingClientRect().height > 0);
      const parts = levels.flatMap(child => [...child.children].filter(part => part.getBoundingClientRect().height > 0));
      // The item's diagram, centred on its place: the base, then each level in front of it.
      const depth = (parts.length ? step * 1.5 : levels.length ? step : 0);
      const base = cardRect.left - box.left + cardRect.width / 2 + depth / 2;
      bar(cardRect, base, colourOf(card));
      for (const level of levels) bar(level.getBoundingClientRect(), base - step, colourOf(level));
      for (const part of parts) bar(part.getBoundingClientRect(), base - step * 1.5, colourOf(part));
    }
    return layer;
  };

  const setSide = async (next: boolean) => {
    side = next;
    // The items stay in place under the bars, out of reach: inert, so nothing there takes a click or focus (a
    // component can show a part again under a hidden ancestor, as a FAB menu's open items do).
    const flat = stage.querySelector<HTMLElement>('.playground__scene');
    if (next && !overlay) {
      overlay = draw();
      stage.append(overlay);
      stage.classList.add('is-layers');
      if (flat) flat.inert = true;
    } else if (!next && overlay) {
      overlay.remove();
      overlay = null;
      stage.classList.remove('is-layers');
      if (flat) flat.inert = false;
    }
  };

  return {
    setSide,
    isSide: () => side,
    destroy() {
      overlay?.remove();
      overlay = null;
      stage.classList.remove('is-layers');
      const flat = stage.querySelector<HTMLElement>('.playground__scene');
      if (flat) flat.inert = false;
    },
  };
}
