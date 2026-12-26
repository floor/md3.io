// The tooltip a page opens with, over the app it is in, in a device (src/server/tooltip-screens.ts, tooltip-app.ts).
// Material keeps one tooltip open in a page and hides it once the pointer leaves, so this one, which every figure shows as
// it stands, is the factory's kept in place. The app says what it belongs to, and hears its actions.
import createTooltip from 'material/components/tooltip';
import type { ElementComponent } from 'material/elements';
import { surfaceKit } from '../playground/surface';

/** Shows the tooltip at an element (one that is there prevents the event's default), hides it, and tells what it was asked. */
export const TIP_SHOW = 'catalog-tooltip-show', TIP_HIDE = 'catalog-tooltip-hide', TIP_ACTION = 'catalog-tooltip-action';

interface Options { position?: string; actions?: { label: string }[]; variant?: string }
/** Between the tooltip and its element, and at least that much from the screen's edges (docs/components/tooltip.md). */
const GAP = 4, EDGE = 8;

export const tooltipOver = (options: Record<string, unknown>): ElementComponent => {
  const { target: _, position = 'bottom', actions, ...rest } = options as Options & { target?: unknown };
  const host = document.createElement('div'), stop = new AbortController(), { signal } = stop, kit = surfaceKit(host);
  host.className = 'catalog-tooltip-over is-shut';
  const outer = () => { const root = host.getRootNode(); return root instanceof ShadowRoot ? root.host as HTMLElement : undefined; };
  const tooltip = createTooltip({ ...rest, position, target: document.createElement('span'), showOnHover: false, showOnFocus: false,
    actions: actions?.map(action => ({ ...action, onClick: () => outer()?.dispatchEvent(new CustomEvent(TIP_ACTION, { detail: action.label, bubbles: true, composed: true })) })) } as never);
  host.append(tooltip.element);
  let target: HTMLElement | undefined;
  // The device is drawn at a scale, which rects have and styles do not.
  const place = () => {
    if (!target?.isConnected || !host.offsetWidth) return;
    const box = host.getBoundingClientRect(), at = target.getBoundingClientRect(), scale = box.width / host.offsetWidth, element = tooltip.element;
    const [side, anchor] = position.split('-'), left = (at.left - box.left) / scale, width = at.width / scale, spare = width - element.offsetWidth;
    const start = getComputedStyle(host).direction === 'rtl' ? 'end' : 'start', across = left + (anchor ? anchor === start ? 0 : spare : spare / 2);
    element.style.left = `${Math.max(EDGE, Math.min(across, host.offsetWidth - element.offsetWidth - EDGE))}px`;
    element.style.top = `${side === 'top' ? (at.top - box.top) / scale - GAP - element.offsetHeight : (at.bottom - box.top) / scale + GAP}px`;
  };
  const show = (shown: boolean) => {
    if (shown) place();
    host.classList.toggle('is-shut', !shown);
    // With actions it is reached and read; without, it repeats its button's name.
    const live = shown && !!actions?.length;
    tooltip.element.toggleAttribute('inert', !live);
    if (live) tooltip.element.removeAttribute('aria-hidden'); else tooltip.element.setAttribute('aria-hidden', 'true');
    kit.announce(shown);
  };
  kit.onOpenRequest(() => show(true));
  queueMicrotask(() => {
    const figure = outer();
    figure?.addEventListener(TIP_SHOW, event => { event.preventDefault(); target = (event as CustomEvent<HTMLElement>).detail; show(true); }, { signal });
    figure?.addEventListener(TIP_HIDE, () => show(false), { signal });
  });
  const observer = new ResizeObserver(place);
  observer.observe(host);
  return { element: host, destroy: () => { stop.abort(); observer.disconnect(); tooltip.destroy(); } } as ElementComponent;
};
