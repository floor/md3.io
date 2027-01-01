// The places a component can go to, shown over the figure while it is picked up. They are measured from the live scaffold,
// so they are where its bars, rails and panes are on the device shown; a pane that is not on screen is only in the panel.
import type { Target } from '../../../shared/builder';

/** How tall, or wide, an empty bar's or rail's place shows, in the app's own pixels. */
const EMPTY = { bar: 72, rail: 96 };

export function dropPlaces(block: HTMLElement, viewport: HTMLElement, live: (id: string) => HTMLElement | null, choose: (target: Target, index?: number) => void) {
  const layer = document.createElement('div');
  layer.className = 'playground__builder-places';
  // The panel's list is the same places, for a keyboard and a screen reader.
  layer.setAttribute('aria-hidden', 'true');
  layer.hidden = true;
  const line = document.createElement('div');
  line.className = 'playground__builder-line';
  let shown: { target: Target; zone: HTMLElement }[] = [], frame = 0;
  block.append(layer);

  const childrenOf = (target: Target) => {
    const scaffold = live(target.frame);
    return scaffold ? [...scaffold.children].filter((child): child is HTMLElement => child instanceof HTMLElement) : [];
  };
  const holder = (target: Target) => childrenOf(target).find(child => (target.place.id === 'navigation' ? child.localName.startsWith('m-navigation') : child.slot === target.place.id) && child.getClientRects().length > 0);
  /** Where a place is on the screen, or null where it is not. */
  const rectOf = (target: Target): DOMRect | null => {
    const held = holder(target)?.getBoundingClientRect();
    if (held && held.width > 0 && held.height > 0) return held;
    const scaffold = live(target.frame), box = scaffold?.getBoundingClientRect();
    if (!scaffold || !box?.width || target.place.pane || target.place.many) return null;
    const scale = box.width / scaffold.offsetWidth, bar = EMPTY.bar * scale, compact = scaffold.offsetWidth < 600;
    if (target.place.id === 'top') return new DOMRect(box.left, box.top, box.width, bar);
    if (target.place.id === 'navigation' && !compact) return new DOMRect(box.left, box.top, EMPTY.rail * scale, box.height);
    return new DOMRect(box.left, box.bottom - bar, box.width, bar);
  };
  const measure = () => {
    const around = layer.getBoundingClientRect(), stage = viewport.getBoundingClientRect();
    for (const { target, zone } of shown) {
      const rect = rectOf(target);
      const left = Math.max(rect?.left ?? 0, stage.left), top = Math.max(rect?.top ?? 0, stage.top), right = Math.min(rect?.right ?? 0, stage.right), bottom = Math.min(rect?.bottom ?? 0, stage.bottom);
      zone.hidden = !rect || right - left < 4 || bottom - top < 4;
      if (!zone.hidden) Object.assign(zone.style, { left: `${left - around.left}px`, top: `${top - around.top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    }
    // The device can change under them, moved, turned or another.
    frame = requestAnimationFrame(measure);
  };

  /** The place under a point, and where in it: the last drawn is the one on top. */
  const at = (x: number, y: number): { target: Target; index?: number } | null => {
    const hit = shown.findLast(({ zone }) => {
      if (zone.hidden) return false;
      const box = zone.getBoundingClientRect();
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
    if (!hit) return null;
    const held = hit.target.place.many ? [...holder(hit.target)?.querySelectorAll<HTMLElement>(':scope > [data-node]') ?? []] : [];
    const index = held.findIndex(child => { const box = child.getBoundingClientRect(); return y < box.top + box.height / 2; });
    return { target: hit.target, ...(held.length && index >= 0 ? { index } : {}) };
  };
  const over = (x: number, y: number) => {
    const found = at(x, y);
    for (const { target, zone } of shown) zone.toggleAttribute('data-over', target === found?.target);
    const pane = found?.target.place.many ? holder(found.target) : undefined, held = pane ? [...pane.querySelectorAll<HTMLElement>(':scope > [data-node]')] : [];
    line.hidden = !held.length || !!found?.target.replaces;
    if (line.hidden) return;
    const around = layer.getBoundingClientRect(), box = pane!.getBoundingClientRect(), next = found!.index === undefined ? null : held[found!.index]!;
    const y0 = next ? next.getBoundingClientRect().top - 4 : held.at(-1)!.getBoundingClientRect().bottom + 4;
    Object.assign(line.style, { left: `${box.left - around.left + 8}px`, width: `${Math.max(0, box.width - 16)}px`, top: `${Math.min(y0, box.bottom) - around.top}px` });
  };
  layer.addEventListener('pointermove', event => over(event.clientX, event.clientY));
  layer.addEventListener('click', event => { const found = at(event.clientX, event.clientY); if (found) choose(found.target, found.index); });

  const hide = () => { cancelAnimationFrame(frame); frame = 0; layer.hidden = true; layer.replaceChildren(); shown = []; };
  return {
    show(targets: Target[]) {
      hide();
      // The panes first: an empty bar's place is over its pane.
      shown = [...targets].sort((a, b) => Number(!!b.place.many) - Number(!!a.place.many)).map(target => {
        const zone = document.createElement('div');
        zone.className = 'playground__builder-place';
        zone.textContent = target.place.name;
        return { target, zone };
      });
      line.hidden = true;
      layer.append(...shown.map(({ zone }) => zone), line);
      layer.hidden = false;
      measure();
    },
    hide, at, over,
    destroy() { hide(); layer.remove(); },
  };
}
