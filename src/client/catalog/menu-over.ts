// A menu over the app that opens it, in a device (src/server/menu-screens.ts, menu-app.ts). The page loads with it open,
// and several figures show theirs at once, so it is the factory's menu kept in place, as the page's other figures
// (menu.ts): <m-menu> opens in the top layer, one at a time. The app says what opened it, and hears what is chosen.
import createMenu, { type MenuConfig } from 'material/components/menu';
import type { ElementComponent } from 'material/elements';
import type { Entries, Item, MenuScene } from '../../shared/content/menu-properties';
import { surfaceKit } from '../playground/surface';

/** Asks for the menu, from a button (a menu that is there prevents the event's default); `first` is the page's own opening, which takes no focus. */
export const MENU_OPEN = 'catalog-menu-open', MENU_CHOICE = 'catalog-menu-choice';
export interface MenuOpen { opener: HTMLElement; first?: boolean }

// The items declared in edited code, as <m-menu> reads them; an icon comes from the item it was (by its value).
export const declared = (parent: Element, was: Entries): Entries => [...parent.children].filter(child => child.localName === 'm-menu-item').map(child => {
  if (child.hasAttribute('divider')) return { type: 'divider' };
  if (child.hasAttribute('gap')) return { type: 'gap' };
  const text = [...child.childNodes].filter(node => !(node instanceof Element)).map(node => node.textContent).join('').trim();
  const id = child.getAttribute('value') ?? text;
  const before = was.find(entry => 'id' in entry && entry.id === id) as Item | undefined;
  const submenu = declared(child, (before?.submenu ?? []) as Entries);
  return { id, text, icon: before?.icon, shortcut: child.getAttribute('shortcut') ?? undefined, supportingText: child.getAttribute('supporting-text') ?? undefined,
    disabled: child.hasAttribute('disabled'), ...(submenu.length ? { hasSubmenu: true, submenu } : {}) };
}) as Entries;

/** Between the menu and what opens it, and at least that much from the screen's edges. */
const GAP = 4, EDGE = 8;

export const menuOver = (options: Record<string, unknown>, { selected }: MenuScene): ElementComponent => {
  const { items, trigger: _, position = 'bottom-end', ...rest } = options as { items: Entries; trigger?: unknown; position?: string };
  const own = rest as Partial<MenuConfig>;
  const host = document.createElement('div'), stop = new AbortController(), { signal } = stop;
  host.className = 'catalog-menu-over';
  const kit = surfaceKit(host);
  let entries = items, config = own, chosen = selected, opener: HTMLElement | undefined, shown = false;

  const build = () => {
    const menu = createMenu({ ...config, items: entries, opener: document.createElement('span'), container: host, layer: undefined, closeOnClickOutside: false } as MenuConfig);
    menu.element.classList.add('catalog-menu__shown');
    menu.element.removeAttribute('popover');
    menu.element.inert = true;
    host.append(menu.element);
    if (chosen) menu.setSelected(chosen);
    menu.on?.('select', (event: { itemId?: string; item?: { id?: string } }) => {
      const id = event?.itemId ?? event?.item?.id;
      if (!id) return;
      if (chosen) { chosen = id; menu.setSelected(id); }
      show(false);
      // First the focus back, then the choice: it may take away the button that opened the menu, and say what has it next.
      opener?.focus({ preventScroll: true });
      outer()?.dispatchEvent(new CustomEvent(MENU_CHOICE, { detail: id, bubbles: true, composed: true }));
    });
    return menu;
  };
  const outer = () => { const root = host.getRootNode(); return root instanceof ShadowRoot ? root.host as HTMLElement : undefined; };
  // Below its button or above it, from its start or its end; on the other side where there is no room, and moved to
  // fit where neither has any: in the app's screen, and in the part of it the stage shows. The device is drawn at a
  // scale, which rects have and styles do not.
  const place = () => {
    if (!opener?.isConnected || !host.offsetWidth) return;
    const element = menu.element, box = host.getBoundingClientRect(), at = opener.getBoundingClientRect(), scale = box.width / host.offsetWidth;
    const top = (at.top - box.top) / scale, bottom = (at.bottom - box.top) / scale, height = element.offsetHeight, width = element.offsetWidth;
    const stage = outer()?.closest('.device-stage__viewport')?.getBoundingClientRect() ?? box;
    const from = Math.max(0, (stage.top - box.top) / scale) + EDGE, to = Math.min(host.offsetHeight, (stage.bottom - box.top) / scale) - EDGE;
    const below = bottom + GAP + height <= to, above = top - GAP - height >= from;
    const up = position.startsWith('top') ? above || !below : above && !below;
    const atRight = position.endsWith('end') !== (getComputedStyle(host).direction === 'rtl');
    const left = atRight ? (at.right - box.left) / scale - width : (at.left - box.left) / scale;
    element.classList.toggle('mtrl-menu--position-top', up);
    Object.assign(element.style, { position: 'absolute', right: 'auto', bottom: 'auto', top: `${Math.max(from, Math.min(up ? top - GAP - height : bottom + GAP, to - height))}px`, left: `${Math.max(EDGE, Math.min(left, host.offsetWidth - width - EDGE))}px` });
  };
  const show = (open: boolean) => {
    if (open === shown) return;
    shown = open;
    if (open) place();
    menu.element.classList.toggle('mtrl-menu--visible', open);
    menu.element.removeAttribute('aria-hidden');
    menu.element.inert = !open;
    opener?.setAttribute('aria-expanded', String(open));
    kit.announce(open);
  };
  let menu = build();
  const openFrom = ({ opener: from, first }: MenuOpen) => {
    if (shown) { const same = from === opener; show(false); if (same) return; }
    opener = from;
    if (first) { kit.settle(() => show(true)); return; }
    show(true);
    menu.element.querySelector<HTMLElement>('[role^=menuitem]:not([aria-disabled=true])')?.focus({ preventScroll: true });
  };

  kit.onOpenRequest(() => { if (opener) show(true); });
  kit.onEdit(markup => {
    const template = document.createElement('template');
    template.innerHTML = markup;
    const element = template.content.querySelector('m-menu');
    if (!element) return false;
    const attribute = (name: string) => element.getAttribute(name) ?? undefined;
    config = { ...own, variant: attribute('variant') ?? own.variant, color: attribute('color') ?? own.color, dense: element.hasAttribute('dense') } as Partial<MenuConfig>;
    entries = declared(element, items);
    const open = shown;
    show(false);
    menu.destroy();
    menu = build();
    show(open);
    return true;
  });
  // Once in the page: Escape closes it, and so does a press or a scroll in the app around it.
  queueMicrotask(() => {
    const figure = outer(), app = figure?.closest<HTMLElement>('[data-menu-app]');
    if (!figure || !app) return;
    figure.addEventListener(MENU_OPEN, event => { event.preventDefault(); openFrom((event as CustomEvent<MenuOpen>).detail); }, { signal });
    app.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !shown) return;
      event.preventDefault();
      show(false);
      opener?.focus({ preventScroll: true });
    }, { signal, capture: true });
    app.addEventListener('pointerdown', event => { const path = event.composedPath(); if (!path.includes(menu.element) && !(opener && path.includes(opener))) show(false); }, { signal });
    app.addEventListener('scroll', event => { if (!event.composedPath().includes(menu.element)) show(false); }, { signal, capture: true });
  });
  const observer = new ResizeObserver(() => { if (shown) place(); });
  observer.observe(host);
  return { element: host, destroy: () => { stop.abort(); observer.disconnect(); menu.destroy(); } } as ElementComponent;
};
