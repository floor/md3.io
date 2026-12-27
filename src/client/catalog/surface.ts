// The overlay cards (dialog, menu, snackbar, tooltip, time picker, tabs and
// toolbar) hold a live factory in a shadow root: a trigger inside the card,
// and the real overlay, which opens and closes normally over the page.
import { defineElement, registerStyles, type ElementComponent } from 'material/elements';

registerStyles({
  'catalog-surface': ':host{display:block}*,*::before,*::after{box-sizing:border-box}'
    + ':host .catalog-tooltip{display:flex;flex-direction:column;align-items:center}'
    + '.catalog-picker dialog{position:static;display:block;margin:0;inset:auto;transform:none;max-height:none}'
    + '.catalog-picker>.mtrl-datepicker{display:contents}'
    // Over an app in a device: the picker's own scrim, which a dialog out of the top layer does not draw. It comes and
    // goes as material's dialog's does (500ms in, 150ms out).
    + '.catalog-picker--app{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;background:color-mix(in srgb,var(--mtrl-sys-color-scrim) 32%,transparent);transition:background-color 500ms linear}'
    + '.catalog-picker--app.is-shut{visibility:hidden;background:transparent;transition:background-color 150ms linear,visibility 0s 150ms}'
    + '.catalog-picker--app dialog:not([open]){display:none}'
    + '@media (prefers-reduced-motion:reduce){.catalog-picker--app.catalog-picker--app{transition:none}}'
    // An inline time picker has no dialog: its surface is the part shown.
    + '.catalog-picker>*>:not(dialog):not(:has(dialog)):not([part=inline]){display:none}',
});

/** A live overlay card's element: `create` builds its trigger and component. */
export function surface(tag: string, styles: string[], create: () => ElementComponent): void {
  if (customElements.get(tag)) return;
  customElements.define(tag, defineElement({ name: tag, create, styles: ['catalog-surface', ...styles] }).element);
}

/**
 * A figure's element: built from the options its code shows, which the server writes as its `config`. Its `scene` is
 * what stands around it and is no option (the control that opens a menu, a phone's screen).
 */
export function figure(tag: string, styles: string[], create: (options: Record<string, unknown>, scene: Record<string, unknown>) => ElementComponent): void {
  if (customElements.get(tag)) return;
  customElements.define(tag, defineElement({
    name: tag, styles: ['catalog-surface', ...styles], attributes: { config: { type: 'string', config: 'config' }, scene: { type: 'string', config: 'scene' } },
    create: ({ config, scene }) => create(JSON.parse(String(config ?? '{}')) as Record<string, unknown>, JSON.parse(String(scene ?? '{}')) as Record<string, unknown>),
  }).element);
}

/** A container the overlay's scaffolding stays in, off the page. */
export const detached = () => document.createElement('div');

/** The page's document, except that its body is a spare one: a scroll lock on it locks nothing. */
const spareBody = document.createElement('body');
const unlockableDocument = new Proxy(document, {
  get(target, key) {
    if (key === 'body') return spareBody;
    const value = Reflect.get(target, key, target) as unknown;
    return typeof value === 'function' ? value.bind(target) : value;
  },
});

interface InPlacePicker extends ElementComponent {
  open: () => unknown;
  on: (event: 'open' | 'close', listener: () => void) => unknown;
}

// In place, not in the top layer. The library locks scrolling on the dialog's document,
// so this one answers with a spare body and the page itself is never locked.
export const keepInPlace = (root: ParentNode) => {
  for (const dialog of root.querySelectorAll('dialog')) {
    dialog.showModal = () => dialog.setAttribute('open', '');
    Object.defineProperty(dialog, 'ownerDocument', { value: unlockableDocument });
  }
};

/** Opens what no press opened, and leaves the focus where it is: a dialog's `show` takes it away even when inert. */
export const keepFocus = (open: () => void) => {
  let held = document.activeElement;
  while (held?.shadowRoot?.activeElement) held = held.shadowRoot.activeElement;
  open();
  if (held instanceof HTMLElement && held !== document.body && !held.matches(':focus')) held.focus({ preventScroll: true });
};

/**
 * A picker shown open in its card, live, instead of over the page: its dialog opens in
 * place rather than in the top layer. It is inert while opening, so it cannot take
 * focus and scroll the page to itself, and the page keeps its scrolling. Cancel, OK or
 * Escape close it, so a fresh one takes its place.
 */
export function inPlace(build: () => InPlacePicker): ElementComponent {
  const element = document.createElement('div');
  element.className = 'catalog-picker';
  let picker: InPlacePicker | undefined;
  let active = true;
  const mount = () => {
    if (!active) return;
    picker?.destroy();
    const next = build();
    picker = next;
    element.inert = true;
    element.replaceChildren(next.element);
    keepInPlace(next.element);
    const overflow = document.body.style.overflow;
    let settled = false;
    const settle = () => {
      if (settled || picker !== next) return;
      settled = true;
      requestAnimationFrame(() => { if (picker === next) element.inert = false; });
    };
    // The picker also locks its own document just before announcing that it opened.
    next.on('open', () => { document.body.style.overflow = overflow; requestAnimationFrame(settle); });
    next.on('close', () => { if (picker === next && settled) queueMicrotask(mount); });
    keepFocus(() => next.open());
    setTimeout(settle, 1000);
  };
  // Opened outside the page, a dialog skips showModal but still locks the page's scroll,
  // and a card arriving by client navigation connects later than one in the first load.
  const whenConnected = () => {
    if (!active) return;
    if (element.isConnected) mount();
    else requestAnimationFrame(whenConnected);
  };
  queueMicrotask(whenConnected);
  return { element, destroy: () => { active = false; picker?.destroy(); picker = undefined; } } as ElementComponent;
}

/** What a picker over an app gives it (picker-app.ts): a time, or a date and a range's end. */
export interface Picked { value: string | Date; end?: Date | null }
export const PICK = 'catalog-pick', PICKER_OPEN = 'catalog-picker-open';

/** The app around a figure hears what its picker gives. */
export const tellApp = (element: HTMLElement, detail: Picked): void => {
  const root = element.getRootNode();
  if (root instanceof ShadowRoot) root.host.dispatchEvent(new CustomEvent<Picked>(PICK, { detail }));
};

/**
 * A picker over the app that opens it, in a device: open when the page loads, and again when the app asks, with the value
 * the app gives. Closed, it leaves the app alone, and the focus goes back to what opened it.
 */
export function overApp(build: (value?: string, asked?: boolean) => InPlacePicker & { close: () => unknown }): ElementComponent {
  const element = document.createElement('div');
  element.className = 'catalog-picker catalog-picker--app';
  let picker: ReturnType<typeof build> | undefined, active = true;
  const host = () => (element.getRootNode() as ShadowRoot).host as HTMLElement | undefined;
  const closed = (shown: boolean) => {
    element.classList.toggle('is-shut', shown);
    host()?.closest('.property-dialog-screen')?.classList.toggle('is-dialog-closed', shown);
  };
  const show = (value?: string, asked = false) => {
    if (!active) return;
    // The app's own list or button, which a picker's dialog, out of the top layer, does not remember.
    const root = host()?.getRootNode() as Document | ShadowRoot | undefined, opener = asked ? root?.activeElement as HTMLElement | null : null;
    picker?.destroy();
    const next = picker = build(value, asked);
    closed(false);
    // It opens with the page: that must not take the focus, nor scroll to it.
    element.inert = !asked;
    element.replaceChildren(next.element);
    keepInPlace(next.element);
    const overflow = document.body.style.overflow;
    next.on('open', () => {
      document.body.style.overflow = overflow;
      if (!asked) requestAnimationFrame(() => requestAnimationFrame(() => { element.inert = false; }));
    });
    next.on('close', () => {
      if (picker !== next) return;
      const inside = element.contains((element.getRootNode() as ShadowRoot).activeElement);
      closed(true);
      if (inside || asked) opener?.focus({ preventScroll: true });
    });
    if (asked) next.open();
    else keepFocus(() => next.open());
  };
  element.addEventListener('click', event => { if (event.target === element) picker?.close(); });
  const whenConnected = () => {
    if (!active) return;
    if (!element.isConnected) { requestAnimationFrame(whenConnected); return; }
    host()?.addEventListener(PICKER_OPEN, event => show((event as CustomEvent<string | undefined>).detail, true));
    show();
  };
  queueMicrotask(whenConnected);
  return { element, destroy: () => { active = false; picker?.destroy(); picker = undefined; } } as ElementComponent;
}
