// The device stage (src/shared/device-stage.ts): a device chooser, like a browser's device toolbar, and a camera.
// Choosing a kind, a model in its menu, or turning it resizes the screen, the same app, so the content reflows to the
// new size class as an app would when its window changes; the camera then takes that device's view. The reader zooms (the buttons, Ctrl and the
// wheel, a pinch, or + and -) and moves the device (a drag on the stage or the frame, or the arrow keys); Fit shows the
// whole device; the device never leaves the stage whole. On a touch screen one finger scrolls the page, as anywhere
// else, and two move and zoom the device. The server drew the stage, placed it and drew its controls
// (src/server/device-stage.ts). A real window keeps the site's theme, mode and direction as the reader changes them.
import 'material/elements/css/button';
import 'material/elements/css/button-group';
import 'material/elements/css/icon-button';
import { defineButton, defineButtonGroup, defineIconButton } from 'material/elements';
import createMenu from 'material/components/menu';
import createTooltip from 'material/components/tooltip';
import { observeSize } from 'material/core/breakpoints';
import {
  KINDS, MODELS, SIZE_CLASSES, cameraFor, cameraView, deviceAttributes, deviceLabel, deviceOf, deviceSize, deviceSummary, isKind, isModel, keepInView, modelFor, modelsOf,
  sizeClass, startsTurned, turns, viewStyle, zoomAround, type Device, type DeviceKind, type ModelId, type StageConfig, type View,
} from '../../shared/device-stage';
import { applyTheme } from '../theme/theme-sheets';

export function mountDeviceStages(root: ParentNode): () => void {
  // Each stage is made as it nears the view, as a pattern gallery's blocks are: one further down costs nothing on load
  // (its menu, its tooltips, its observers). The server's script has placed it already.
  const undo: (() => void)[] = [];
  const near = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { near.unobserve(entry.target); undo.push(mountStage(entry.target as HTMLElement)); }
  }, { rootMargin: '100% 0px' });
  for (const figure of root.querySelectorAll<HTMLElement>('[data-device-stage]')) near.observe(figure);
  return () => { near.disconnect(); for (const step of undo) step(); };
}

function mountStage(figure: HTMLElement): () => void {
  const config = JSON.parse(figure.dataset.deviceStage!) as StageConfig;
  const viewport = figure.querySelector<HTMLElement>('.device-stage__viewport')!;
  const device = figure.querySelector<HTMLElement>('.device-stage__device')!;
  // The screen drawn in the page, or a real window (an iframe) for content that reads the window itself.
  const screen = figure.querySelector<HTMLElement>('.device-stage__window')!;
  const frame = screen instanceof HTMLIFrameElement ? screen : null;
  // A still stage (a page's header) is only placed, by its own CSS (cameraStyle), whatever its size.
  if (config.still) return () => {};
  const undo: (() => void)[] = [];
  const listen = <K extends keyof HTMLElementEventMap>(target: HTMLElement, type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions) => {
    target.addEventListener(type, handler, options);
    undo.push(() => target.removeEventListener(type, handler, options));
  };

  // The kind shown, the model chosen for each kind (kept as the reader switches kinds), and the turn.
  let kind: DeviceKind = isKind(config.device) ? config.device : 'phone';
  const chosen = Object.fromEntries((Object.keys(KINDS) as DeviceKind[]).map(id => [id, modelFor(id, config.models?.[id])])) as Record<DeviceKind, ModelId>;
  let landscape = startsTurned(config, kind);
  let current: Device = deviceOf(chosen[kind], landscape);
  let view: View = { zoom: 1, x: 0, y: 0 };
  // What the view becomes when the stage's size changes: the camera's, until the reader fits the device (fitted again) or
  // moves or zooms it (their own view, with a part of the device kept in sight).
  let follow = () => {};
  const stage = () => ({ width: viewport.clientWidth, height: viewport.clientHeight });
  // The device's whole size; no device is the stage's, at its real size unless its camera says otherwise.
  const sizeOf = () => (current.kind === 'none' ? stage() : deviceSize(current));

  // The controls are the server's: the devices in material's connected button group (one chosen), then the camera's
  // icon buttons, zoom out, its scale (to the real size), zoom in and Fit, each named in material's plain tooltip.
  defineButton();
  defineButtonGroup();
  defineIconButton();
  const group = figure.querySelector<HTMLElement & { value: unknown }>('.device-stage__devices');
  if (group) listen(group, 'change', event => {
    const value = (event as CustomEvent<{ value?: unknown }>).detail?.value ?? group.value;
    const id = Array.isArray(value) ? value[0] : value;
    // Where the stage says which kinds are sideways, each opens as it says; else the turn stays.
    if (isKind(id) && id !== kind) { kind = id; if (Array.isArray(config.landscape)) landscape = startsTurned(config, kind); show(); }
  });
  // The model: material's dense menu of the kind's models, by maker, each with its size (a desktop's, its class).
  // Only a stage with a device has them, and only one with a phone or a tablet has the turn (the server's controls).
  const modelButton = figure.querySelector<HTMLElement>('.device-stage__model');
  const summary = figure.querySelector<HTMLElement>('.device-stage__summary');
  const items = (of: DeviceKind) => modelsOf(of).flatMap((id, index, ids) => {
    const model = MODELS[id] as { group?: string; label: string; width: number; height: number };
    const before = index > 0 ? (MODELS[ids[index - 1]!] as { group?: string }).group : undefined;
    const heading = model.group && model.group !== before ? [...(index > 0 ? [{ type: 'divider' as const }] : []), { type: 'section-label' as const, text: model.group }] : [];
    return [...heading, { id, text: model.label, shortcut: of === 'desktop' ? sizeClass(model.width) : `${model.width} × ${model.height}` }];
  });
  let listed = kind;
  type Menu = {
    on?: (event: string, handler: (event: { itemId?: string; item?: { id?: string } }) => void) => void;
    setItems: (items: unknown[]) => void; setSelected?: (id: string) => void; close: () => void; destroy: () => void;
  };
  const menu = modelButton ? createMenu({ opener: modelButton, class: 'device-stage__menu', items: items(kind), position: 'bottom-start', dense: true, ariaLabel: 'Model' } as never) as unknown as Menu : null;
  if (menu) {
    menu.setSelected?.(current.model);
    menu.on?.('select', event => {
      const id = event?.itemId ?? event?.item?.id;
      if (isModel(id) && MODELS[id].kind === kind && id !== chosen[kind]) { chosen[kind] = id; show(); }
    });
    undo.push(() => menu.destroy());
  }
  // The turn: phones and tablets, upright or sideways.
  const turn = figure.querySelector<HTMLElement>('[data-turn]');
  if (turn) listen(turn, 'click', () => { landscape = !landscape; show(); });
  // The window size class, as material measures it on the screen the content meets (the server wrote it from M3's
  // widths, sizeClass): the same, unless a page gives material other breakpoints.
  const classes = Object.fromEntries(SIZE_CLASSES.map(([label]) => [label.toLowerCase(), label]));
  if (summary) {
    const measured = observeSize(screen);
    measured.on('change', size => { summary.textContent = deviceSummary(current, classes[size]); });
    undo.push(() => measured.destroy());
  }
  const scale = figure.querySelector<HTMLElement>('.device-stage__scale')!;
  listen(scale, 'click', () => zoomTo(1 / view.zoom));
  // The buttons with a text: extra small for a mouse, as the server drew them; small for a finger, which needs 48 px and
  // finds 32 there. The others are small, zoomed out for a mouse (device-stage.css).
  const sized = [...(modelButton ? [modelButton] : []), scale];
  const coarse = matchMedia('(pointer: coarse)');
  const size = () => { for (const control of sized) control.setAttribute('size', coarse.matches ? 's' : 'xs'); };
  size();
  coarse.addEventListener('change', size);
  undo.push(() => coarse.removeEventListener('change', size));
  const zooms: Record<string, () => void> = { out: () => zoomTo(1 / 1.25), in: () => zoomTo(1.25), fit: () => fit() };
  const named = [...figure.querySelectorAll<HTMLElement>('[data-zoom]')];
  for (const button of named) listen(button, 'click', () => zooms[button.dataset.zoom!]?.());
  for (const target of [...named, scale, ...(turn ? [turn] : [])]) {
    const tooltip = createTooltip({ text: target.getAttribute('aria-label') ?? '', variant: 'plain', target, position: 'bottom' }) as { destroy?: () => void };
    undo.push(() => tooltip.destroy?.());
  }

  const apply = () => {
    Object.assign(device.style, viewStyle(view, !!config.overlays && !frame));
    scale.textContent = `${Math.round(view.zoom * 100)}%`;
    scale.setAttribute('aria-label', `Zoom ${Math.round(view.zoom * 100)}%: real size`);
  };
  const reset = () => { follow = reset; view = cameraView(sizeOf(), cameraFor(config, current), stage()); apply(); };
  // Fit shows the whole device; the content alone, at its real size in the middle.
  const fit = () => { follow = fit; view = cameraView(sizeOf(), { zoom: current.kind === 'none' ? 1 : 'fit' }, stage()); apply(); };
  // The reader's own view: moved or zoomed, the device keeps a part of itself on the stage.
  const setOwnView = (next: View) => { follow = () => setOwnView(view); view = keepInView(next, sizeOf(), stage()); apply(); };
  const zoomTo = (factor: number, x = stage().width / 2, y = stage().height / 2) => setOwnView(zoomAround(view, factor, x, y));
  const move = (dx: number, dy: number) => setOwnView({ ...view, x: view.x + dx, y: view.y + dy });

  // The device shown: the kind's chosen model, turned or not. The same app at the new size (the device's custom
  // properties size its screen): it reflows, as an app does when its window changes.
  function show() {
    current = deviceOf(chosen[kind], landscape);
    for (const [name, value] of Object.entries(deviceAttributes(current))) {
      if (value === null) device.removeAttribute(name); else device.setAttribute(name, value);
    }
    const label = deviceLabel(config.title, current);
    if (frame) { frame.width = String(current.width); frame.height = String(current.height); frame.title = label; }
    else screen.setAttribute('aria-label', label);
    viewport.setAttribute('aria-label', `${label}: drag the frame to move it, Ctrl and the wheel or a pinch to zoom`);
    if (modelButton && summary) {
      modelButton.textContent = current.label;
      modelButton.setAttribute('aria-label', `Model: ${current.label}`);
      modelButton.hidden = summary.hidden = kind === 'none';
      summary.textContent = deviceSummary(current);
    }
    if (turn) {
      turn.hidden = !turns(kind);
      turn.toggleAttribute('selected', current.landscape);
    }
    if (menu && listed !== kind) { menu.setItems(items(kind)); listed = kind; }
    menu?.setSelected?.(current.model);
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

  // A control of the app that takes the focus outside the stage makes the browser scroll the stage to it, where nothing
  // scrolls back: the device moves by as much instead, so it can be dragged back or fitted.
  listen(viewport, 'scroll', () => {
    const { scrollLeft, scrollTop } = viewport;
    if (!scrollLeft && !scrollTop) return;
    viewport.scrollTo({ left: 0, top: 0, behavior: 'instant' });
    move(-scrollLeft, -scrollTop);
  });

  const resized = new ResizeObserver(() => follow());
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
  return () => { for (const step of undo) step(); };
}
