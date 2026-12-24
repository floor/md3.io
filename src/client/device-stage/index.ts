// The device stage (src/shared/device-stage.ts): a device chooser, like a browser's device toolbar, and a camera.
// Choosing a device resizes its screen, the same app, so the content reflows to the new size class as an app would
// when its window changes; the camera then takes that device's view. The reader zooms (the buttons, Ctrl and the
// wheel, a pinch, or + and -) and moves the device (a drag on the stage or the frame, or the arrow keys); Fit shows the
// whole device; the device never leaves the stage whole. On a touch screen one finger scrolls the page, as anywhere
// else, and two move and zoom the device. The server drew the stage, placed it and drew its controls
// (src/server/device-stage.ts). A real window keeps the site's theme, mode and direction as the reader changes them.
import 'material/elements/css/button';
import 'material/elements/css/button-group';
import 'material/elements/css/icon-button';
import { defineButtonGroup, defineIconButton } from 'material/elements';
import createTooltip from 'material/components/tooltip';
import { DEVICES, deviceSize, deviceStyle, isDevice, keepInView, viewOf, zoomAround, type DeviceId, type StageConfig, type View } from '../../shared/device-stage';
import { applyTheme } from '../theme/theme-sheets';

export function mountDeviceStages(root: ParentNode): () => void {
  const undo = [...root.querySelectorAll<HTMLElement>('[data-device-stage]')].map(mountStage);
  return () => { for (const step of undo) step(); };
}

function mountStage(figure: HTMLElement): () => void {
  const config = JSON.parse(figure.dataset.deviceStage!) as StageConfig;
  const viewport = figure.querySelector<HTMLElement>('.device-stage__viewport')!;
  const device = figure.querySelector<HTMLElement>('.device-stage__device')!;
  // The screen drawn in the page, or a real window (an iframe) for content that reads the window itself.
  const screen = figure.querySelector<HTMLElement>('.device-stage__window')!;
  const frame = screen instanceof HTMLIFrameElement ? screen : null;
  const undo: (() => void)[] = [];
  const listen = <K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
    target.addEventListener(type, handler, options);
    undo.push(() => target.removeEventListener(type, handler, options));
  };

  let current: DeviceId = isDevice(config.device) ? config.device : 'phone';
  let view: View = { zoom: 1, x: 0, y: 0 };
  // Until the reader moves or zooms, the view is the camera's, and follows the stage's size.
  let own = false;
  const stage = () => ({ width: viewport.clientWidth, height: viewport.clientHeight });

  // The controls are the server's: the devices in material's connected button group (one chosen), then the camera's
  // icon buttons, zoom out, its scale (to the real size), zoom in and Fit, each named in material's plain tooltip.
  defineButtonGroup();
  defineIconButton();
  const group = figure.querySelector<HTMLElement & { value: unknown }>('.device-stage__devices');
  if (group) listen(group, 'change', event => {
    const value = (event as CustomEvent<{ value?: unknown }>).detail?.value ?? group.value;
    const id = Array.isArray(value) ? value[0] : value;
    if (isDevice(id)) setDevice(id);
  });
  const scale = figure.querySelector<HTMLButtonElement>('.device-stage__scale')!;
  listen(scale, 'click', () => zoomTo(1 / view.zoom));
  // Extra small for a mouse, as the server drew them; small for a finger, which needs 48 px and finds 32 there.
  const sized = [...(group ? [group] : []), ...figure.querySelectorAll<HTMLElement>('.device-stage__camera m-icon-button')];
  const coarse = matchMedia('(pointer: coarse)');
  const size = () => { for (const control of sized) control.setAttribute('size', coarse.matches ? 's' : 'xs'); };
  size();
  coarse.addEventListener('change', size);
  undo.push(() => coarse.removeEventListener('change', size));
  const zooms: Record<string, () => void> = { out: () => zoomTo(1 / 1.25), in: () => zoomTo(1.25), fit: () => fit() };
  const named = [...figure.querySelectorAll<HTMLElement>('[data-zoom]')];
  for (const button of named) listen(button, 'click', () => zooms[button.dataset.zoom!]?.());
  for (const target of [...named, scale]) {
    const tooltip = createTooltip({ text: target.getAttribute('aria-label') ?? '', variant: 'plain', target, position: 'bottom' }) as { destroy?: () => void };
    undo.push(() => tooltip.destroy?.());
  }

  const apply = () => {
    device.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`;
    scale.textContent = `${Math.round(view.zoom * 100)}%`;
    scale.setAttribute('aria-label', `Zoom ${Math.round(view.zoom * 100)}%: real size`);
    figure.dataset.placed = '';
  };
  const reset = () => { own = false; view = viewOf(DEVICES[current], config.cameras?.[current], stage()); apply(); };
  const fit = () => { own = true; view = viewOf(DEVICES[current], { zoom: 'fit' }, stage()); apply(); };
  // The reader's own view: moved or zoomed, the device keeps a part of itself on the stage.
  const setOwnView = (next: View) => { own = true; view = keepInView(next, deviceSize(DEVICES[current]), stage()); apply(); };
  const zoomTo = (factor: number, x = stage().width / 2, y = stage().height / 2) => setOwnView(zoomAround(view, factor, x, y));
  const move = (dx: number, dy: number) => setOwnView({ ...view, x: view.x + dx, y: view.y + dy });

  function setDevice(id: DeviceId) {
    if (id === current) return;
    device.classList.replace(`device-stage__device--${current}`, `device-stage__device--${id}`);
    current = id;
    device.setAttribute('style', deviceStyle(id));
    // The same app at the new size (the device's custom properties size its screen): it reflows, as an app does when
    // its window changes.
    const label = `${config.title} on a ${DEVICES[id].label.toLowerCase()}`;
    if (frame) { frame.width = String(DEVICES[id].width); frame.height = String(DEVICES[id].height); frame.title = label; }
    else screen.setAttribute('aria-label', label);
    viewport.setAttribute('aria-label', `${label}: drag the frame to move it, Ctrl and the wheel or a pinch to zoom`);
    reset();
  }

  // A drag on the stage or the frame moves the device; the screen keeps its own pointer and keys, as an app does.
  const inApp = (event: Event) => event.target instanceof Node && screen.contains(event.target);
  let drag: { id: number; x: number; y: number } | null = null;
  listen(viewport, 'pointerdown', event => {
    // A finger is the touch events' (below): one scrolls the page, two move the device.
    if (event.button !== 0 || event.pointerType === 'touch' || inApp(event)) return;
    // A drag is not a selection: the press would start one, which the move would spread into the app's text. The
    // stage still takes the focus, for its keys.
    event.preventDefault();
    viewport.focus({ preventScroll: true });
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    viewport.setPointerCapture(event.pointerId);
    viewport.dataset.dragging = '';
  });
  listen(viewport, 'pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    move(event.clientX - drag.x, event.clientY - drag.y);
    drag = { ...drag, x: event.clientX, y: event.clientY };
  });
  const end = (event: PointerEvent) => { if (drag?.id === event.pointerId) { drag = null; delete viewport.dataset.dragging; } };
  listen(viewport, 'pointerup', end);
  listen(viewport, 'pointercancel', end);
  // Two fingers, anywhere on the stage, move the device with their midpoint and zoom it as they spread; one finger is
  // left to the page, which scrolls (touch-action: pan-x pan-y, device-stage.css), or to the app it touches.
  let pinch: { distance: number; x: number; y: number } | null = null;
  const pair = (event: TouchEvent) => {
    const [a, b] = [event.touches[0]!, event.touches[1]!], box = viewport.getBoundingClientRect();
    return { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, x: (a.clientX + b.clientX) / 2 - box.left, y: (a.clientY + b.clientY) / 2 - box.top };
  };
  listen(viewport, 'touchstart', event => { if (event.touches.length === 2) { pinch = pair(event); event.preventDefault(); } }, { passive: false });
  listen(viewport, 'touchmove', event => {
    if (!pinch || event.touches.length !== 2) return;
    event.preventDefault();
    const next = pair(event);
    const zoomed = zoomAround(view, next.distance / pinch.distance, pinch.x, pinch.y);
    setOwnView({ ...zoomed, x: zoomed.x + next.x - pinch.x, y: zoomed.y + next.y - pinch.y });
    pinch = next;
  }, { passive: false });
  const lift = (event: TouchEvent) => { if (event.touches.length < 2) pinch = null; };
  listen(viewport, 'touchend', lift);
  listen(viewport, 'touchcancel', lift);
  // Ctrl and the wheel, or a pinch (which a browser sends as one), zooms around the pointer; the wheel alone scrolls
  // the page.
  listen(viewport, 'wheel', event => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const box = viewport.getBoundingClientRect();
    zoomTo(Math.exp(-event.deltaY * 0.01), event.clientX - box.left, event.clientY - box.top);
  }, { passive: false });
  listen(viewport, 'keydown', event => {
    if (inApp(event)) return;
    const step = event.shiftKey ? 120 : 40;
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (event.key in moves) move(...moves[event.key]!);
    else if (event.key === '+' || event.key === '=') zoomTo(1.25);
    else if (event.key === '-') zoomTo(1 / 1.25);
    else if (event.key === '0') reset();
    else return;
    event.preventDefault();
  });

  // The stage's size changes the camera's view until the reader has their own.
  const resized = new ResizeObserver(() => { if (!own) reset(); });
  resized.observe(viewport);
  undo.push(() => resized.disconnect());

  // A real window follows the site's theme, mode and direction (a screen in the page has them already).
  const site = document.documentElement;
  const sync = () => {
    const doc = frame?.contentDocument;
    if (!doc?.documentElement) return;
    const root = doc.documentElement;
    for (const name of ['themeMode', 'previewMode', 'themeColor', 'themeStyle', 'themeContrast'] as const) {
      if (site.dataset[name] !== undefined) root.dataset[name] = site.dataset[name];
    }
    root.style.colorScheme = site.style.colorScheme;
    if (site.dir) root.dir = site.dir; else root.removeAttribute('dir');
    const theme = site.dataset.siteTheme ?? site.dataset.theme;
    if (theme && root.dataset.theme !== theme) void applyTheme(doc, theme);
  };
  if (frame) {
    const watched = new MutationObserver(sync);
    watched.observe(site, { attributes: true, attributeFilter: ['data-site-theme', 'data-theme', 'data-theme-mode', 'data-theme-contrast', 'style', 'dir'] });
    undo.push(() => watched.disconnect());
    listen(frame, 'load', sync);
    sync();
  }

  reset();
  return () => { for (const step of undo) step(); delete figure.dataset.placed; };
}
