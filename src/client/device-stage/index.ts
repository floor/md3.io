// The device stage (src/shared/device-stage.ts): a device chooser, like a browser's device toolbar, and a camera.
// Choosing a device resizes its screen, the same app, so the content reflows to the new size class as an app would
// when its window changes; the camera then takes that device's view. The reader zooms (the buttons, Ctrl and the
// wheel, a pinch, or + and -) and moves the device (a drag on the stage or the frame, or the arrow keys); Fit shows the
// whole device. The server drew the stage, placed it and drew its controls (src/server/device-stage.ts).
// A real window keeps the site's theme and mode as the reader changes them.
import 'material/elements/css/icon-button';
import { defineIconButton } from 'material/elements';
import { DEVICES, deviceStyle, isDevice, viewOf, zoomAround, type DeviceId, type StageConfig, type View } from '../../shared/device-stage';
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

  // The controls are the server's, material's icon buttons: the devices (one selected), then the camera's zoom, its
  // scale (to the real size), and Fit.
  defineIconButton();
  type Toggle = HTMLElement & { selected: boolean };
  const devices = new Map([...figure.querySelectorAll<Toggle>('[data-device]')].map(button => [button.dataset.device as DeviceId, button]));
  // A toggle flips on a press: the device chosen stays selected, the others not (setDevice).
  for (const [id, button] of devices) listen(button, 'click', () => setDevice(id));
  const scale = figure.querySelector<HTMLButtonElement>('.device-stage__scale')!;
  listen(scale, 'click', () => zoomTo(1 / view.zoom));
  const zooms: Record<string, () => void> = { out: () => zoomTo(1 / 1.25), in: () => zoomTo(1.25), fit: () => fit() };
  for (const button of figure.querySelectorAll<HTMLElement>('[data-zoom]')) listen(button, 'click', () => zooms[button.dataset.zoom!]?.());

  const apply = () => {
    device.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`;
    scale.textContent = `${Math.round(view.zoom * 100)}%`;
    scale.setAttribute('aria-label', `Zoom ${Math.round(view.zoom * 100)}%: real size`);
    figure.dataset.placed = '';
  };
  const reset = () => { own = false; view = viewOf(DEVICES[current], config.cameras?.[current], stage()); apply(); };
  const fit = () => { own = true; view = viewOf(DEVICES[current], { zoom: 'fit' }, stage()); apply(); };
  const zoomTo = (factor: number, x = stage().width / 2, y = stage().height / 2) => { own = true; view = zoomAround(view, factor, x, y); apply(); };
  const move = (dx: number, dy: number) => { own = true; view = { ...view, x: view.x + dx, y: view.y + dy }; apply(); };

  function setDevice(id: DeviceId) {
    for (const [other, button] of devices) button.selected = other === id;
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
    if (event.button !== 0 || inApp(event)) return;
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

  // A real window follows the site's theme and mode (a screen in the page has them already).
  const site = document.documentElement;
  const sync = () => {
    const doc = frame?.contentDocument;
    if (!doc?.documentElement) return;
    const root = doc.documentElement;
    for (const name of ['themeMode', 'previewMode', 'themeColor', 'themeStyle', 'themeContrast'] as const) {
      if (site.dataset[name] !== undefined) root.dataset[name] = site.dataset[name];
    }
    root.style.colorScheme = site.style.colorScheme;
    const theme = site.dataset.siteTheme ?? site.dataset.theme;
    if (theme && root.dataset.theme !== theme) void applyTheme(doc, theme);
  };
  if (frame) {
    const watched = new MutationObserver(sync);
    watched.observe(site, { attributes: true, attributeFilter: ['data-site-theme', 'data-theme', 'data-theme-mode', 'data-theme-contrast', 'style'] });
    undo.push(() => watched.disconnect());
    listen(frame, 'load', sync);
    sync();
  }

  reset();
  return () => { for (const step of undo) step(); delete figure.dataset.placed; };
}
