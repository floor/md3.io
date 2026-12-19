// The menu card: a button that opens the real menu (choosing or Escape closes it). The Overview's
// sections (component-properties.ts) show several menus open at once: <m-menu> always opens in the
// top layer as an auto popover, and the browser keeps one such popover open at a time, so each value
// is a surface of its own, the factory's menu kept in the page, under its button.
import 'material/elements/css/button';
import 'material/elements/css/icon-button';
import 'material/elements/css/menu';
import createButton from 'material/components/button';
import createIconButton from 'material/components/icon-button';
import createMenu, { type MenuConfig } from 'material/components/menu';
import createSplitButton from 'material/components/split-button';
import createFab from 'material/components/fab';
import 'material/elements/css/fab';
import 'material/elements/css/split-button';
import { menuDefaults } from './defaults';
import { localCatalogPicture } from './photo';
import { figure, surface } from './surface';
import { SETTLE_STYLES, surfaceKit } from '../components/playground/surface';
import { registerStyles } from 'material/elements';

// The menu in the page: its box positioned against the surface (a transform makes it the reference
// for the menu's fixed position), the surface as tall as the menu.
registerStyles({
  'catalog-menu': '.catalog-menu{position:relative;transform:translateZ(0);min-height:248px;min-width:240px;display:flex;flex-direction:column;align-items:flex-start}'
    + '.catalog-menu--fab{width:600px;max-width:100%;height:312px;padding:24px 24px 0;box-sizing:border-box;background:var(--mtrl-sys-color-surface);border:8px solid color-mix(in srgb,var(--mtrl-sys-color-outline) 70%,transparent);border-top:0;border-left:0;border-radius:0 0 40px 0;overflow:hidden}'
    + '.catalog-menu__page p{margin:0;font:16px/24px Roboto,sans-serif;color:var(--mtrl-sys-color-on-surface)}.catalog-menu__page mark{background:var(--mtrl-sys-color-secondary-container);color:inherit;border-radius:4px}'
    + '.catalog-menu--fab>.mtrl-fab{position:absolute;right:24px;bottom:32px}'
    + '.catalog-menu--format{min-height:560px;min-width:620px}.catalog-menu--split{min-height:300px}'
    + '.catalog-menu--photo{min-height:464px;width:360px}.catalog-menu--icon,.catalog-menu--split{align-items:flex-end;min-width:260px}'
    + '.catalog-menu__photo{width:360px;border-radius:28px;overflow:hidden;background:var(--mtrl-sys-color-surface)}'
    + '.catalog-menu__photo img{display:block;width:100%;height:180px;object-fit:cover}'
    + '.catalog-menu__bar{display:flex;align-items:center;justify-content:space-between;padding:12px 8px 12px 20px;font:14px/20px Roboto,sans-serif;color:var(--mtrl-sys-color-on-surface)}'
    + '.catalog-menu__bar>span{display:grid}.catalog-menu__bar span span{font-size:13px;color:var(--mtrl-sys-color-on-surface-variant)}',
});

import type { Entries, Item, MenuScene } from '../../shared/content/menu-properties';

// The items declared in edited code, as <m-menu> reads them; an icon comes from the item it was (by its value).
const declared = (parent: Element, was: Entries): Entries => [...parent.children].filter(child => child.localName === 'm-menu-item').map(child => {
  if (child.hasAttribute('divider')) return { type: 'divider' };
  if (child.hasAttribute('gap')) return { type: 'gap' };
  const text = [...child.childNodes].filter(node => !(node instanceof Element)).map(node => node.textContent).join('').trim();
  const id = child.getAttribute('value') ?? text;
  const before = was.find(entry => 'id' in entry && entry.id === id) as Item | undefined;
  const submenu = declared(child, (before?.submenu ?? []) as Entries);
  return { id, text, icon: before?.icon, shortcut: child.getAttribute('shortcut') ?? undefined, supportingText: child.getAttribute('supporting-text') ?? undefined,
    disabled: child.hasAttribute('disabled'), ...(submenu.length ? { hasSubmenu: true, submenu } : {}) };
}) as Entries;

// A figure, from its code's options (the menu's, and its trigger's; or the split button's, whose menu it is) and its scene.
const openMenu = (options: Record<string, unknown>, { kind = 'button', selected, submenu }: MenuScene) => {
  const { items, trigger: triggerOptions, ...rest } = options as { items: Entries; trigger?: Record<string, unknown> };
  const ownEntries = items, ownConfig = (kind === 'split' ? {} : rest) as Partial<MenuConfig>, section = true;
  let config = ownConfig, entries = ownEntries;
  const host = document.createElement('div');
  host.className = `catalog-menu catalog-menu--${kind}`;
  const { component, ...control } = triggerOptions ?? {};
  let opener: HTMLElement;
  let destroyTrigger: () => void;
  if (kind === 'fab') {
    const fab = createFab(control as never);
    const page = document.createElement('div');
    page.className = 'catalog-menu__page';
    page.innerHTML = '<p>The harbour was quiet that morning. Boats knocked gently against the pier, and the gulls waited on the posts for the first nets to come in. <mark>Mara had walked down before sunrise to see the light change over the water</mark>, a habit she had kept since the summer her grandfather taught her to row. She sat on the stone steps, coat buttoned to the chin, and watched the town wake behind her one window at a time.</p>';
    host.append(page, fab.element);
    opener = fab.element;
    destroyTrigger = () => fab.destroy();
  } else if (kind === 'split') {
    const split = createSplitButton(rest as never);
    host.append(split.element);
    opener = split.trailingElement;
    destroyTrigger = () => split.destroy();
  } else {
    const trigger = component === 'icon-button' ? createIconButton(control as never) : createButton(control as never);
    if (kind === 'photo') {
      const card = document.createElement('div');
      card.className = 'catalog-menu__photo';
      card.innerHTML = `${localCatalogPicture('https://picsum.photos/id/1036/720/480', { width: 360, height: 240, alt: 'Tents beside a stone wall in a snowy valley' })}<div class="catalog-menu__bar"><span><strong>Base camp</strong><span>12 Nov 2026</span></span></div>`;
      card.querySelector('.catalog-menu__bar')!.append(trigger.element);
      host.append(card);
    } else host.append(trigger.element);
    opener = trigger.element;
    destroyTrigger = () => trigger.destroy();
  }
  // The real menu, shown in place without opening it: material's registry keeps one open menu per
  // page, and a menu that never opened is not in it, so every section's menus stay up together. Its
  // items keep their own handlers (hover, press, choose, the arrow keys); its button moves focus into it.
  let active = true;
  const build = (items: Entries, owner: HTMLElement) => {
    const built = createMenu({ ...config, openSubmenuOnHover: false, items, opener: document.createElement('span'), container: owner, layer: undefined, closeOnClickOutside: false } as MenuConfig);
    const element = built.element;
    element.classList.add('mtrl-menu--visible', 'catalog-menu__shown');
    element.removeAttribute('aria-hidden');
    element.removeAttribute('popover');
    owner.append(element);
    return built;
  };
  let menu = build(entries, host);
  // A choice shows as the menu's selected item, where the figure has one.
  const onSelect = (event: { itemId?: string; item?: { id?: string } }) => { const id = event?.itemId ?? event?.item?.id; if (id) menu.setSelected(id); };
  // Submenus open beside their item, in this box (material's would open on the page's body, away from
  // the menu shown in place): choosing an item with one shows it; the Submenus figure starts with one open.
  let inner: ReturnType<typeof build> | undefined;
  let openFor: string | undefined = submenu;
  // A submenu leaving: it closes with material's transition (250ms), then goes.
  const leaving = new Map<ReturnType<typeof build>, number>();
  const retire = (old: ReturnType<typeof build>) => {
    old.element.classList.remove('mtrl-menu--visible');
    old.element.inert = true;
    leaving.set(old, window.setTimeout(() => { leaving.delete(old); old.destroy(); }, 250));
  };
  const showSubmenu = (id: string | undefined) => {
    if (inner) retire(inner);
    inner = undefined;
    for (const row of menu.element.querySelectorAll('[aria-expanded=true]')) row.setAttribute('aria-expanded', 'false');
    openFor = id;
    const parent = id ? entries.find(entry => 'id' in entry && entry.id === id) as Item | undefined : undefined;
    if (!parent?.submenu) return;
    inner = build(parent.submenu as Entries, host);
    inner.element.classList.add('mtrl-menu--submenu');
    if (section) inner.on?.('select', () => { show(false); opener.focus({ preventScroll: true }); });
    if (id === submenu && selected) inner.setSelected('custom-1-2');
    // Placed closed, then opened: material's transition, as its own submenus.
    inner.element.classList.remove('mtrl-menu--visible');
    place();
    void inner.element.offsetHeight;
    inner.element.classList.add('mtrl-menu--visible');
  };
  const onRow = (event: Event) => {
    const row = (event.target as Element).closest?.('[data-id]');
    const id = row?.getAttribute('data-id') ?? undefined;
    const item = id ? entries.find(entry => 'id' in entry && entry.id === id) as Item | undefined : undefined;
    if (!item?.hasSubmenu) return;
    if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    showSubmenu(openFor === id && !(event instanceof KeyboardEvent) ? undefined : id);
    if (event instanceof KeyboardEvent) inner?.element.querySelector<HTMLElement>('[role^=menuitem]')?.focus();
  };
  // With a pointer, as material's own: hovering an item with a submenu opens it; hovering another item of
  // the menu, or leaving both menus for a moment, closes it (the Submenus figure goes back to its open one).
  let leaveTimer = 0;
  const rowOf = (event: Event) => (event.target as Element).closest?.('[data-id]')?.getAttribute('data-id') ?? undefined;
  const onOver = (event: Event) => {
    clearTimeout(leaveTimer);
    const id = rowOf(event);
    if (!id || id === openFor) return;
    const item = entries.find(entry => 'id' in entry && entry.id === id) as Item | undefined;
    showSubmenu(item?.hasSubmenu ? id : undefined);
  };
  const onLeave = () => {
    clearTimeout(leaveTimer);
    leaveTimer = window.setTimeout(() => { if (openFor !== submenu) showSubmenu(submenu); }, 300);
  };
  const keep = () => clearTimeout(leaveTimer);
  host.addEventListener('mouseover', (event) => { if (inner?.element.contains(event.target as Node)) keep(); });
  host.addEventListener('mouseout', (event) => { if (inner?.element.contains(event.target as Node) && !inner.element.contains(event.relatedTarget as Node) && !menu.element.contains(event.relatedTarget as Node)) onLeave(); });
  const first = () => menu.element.querySelector<HTMLElement>('[role=menuitem]:not([aria-disabled=true]), [role=menuitemradio], [role=menuitemcheckbox]');
  // A property section's menu (components/playground): it opens and closes with material's transitions,
  // from its own button: the button toggles it, a choice or Escape closes it (focus back to the button), and the
  // block keeps its height. The page loads with it open.
  const kit = surfaceKit(host);
  let shown = true;
  const show = (open: boolean) => {
    if (open === shown) return;
    shown = open;
    menu.element.classList.toggle('mtrl-menu--visible', open);
    menu.element.toggleAttribute('inert', !open);
    if (!open) showSubmenu(undefined);
    else if (submenu) showSubmenu(submenu);
    kit.announce(open);
  };
  const toMenu = (event: Event) => {
    event.preventDefault();
    if (section && shown && !(event instanceof KeyboardEvent)) { show(false); return; }
    show(true);
    first()?.focus();
  };
  opener.addEventListener('click', toMenu);
  // A choice closes it: material's own select, on the menu and on a submenu (an item that opens a submenu is
  // no choice).
  const onChoose = (event: { itemId?: string; item?: { id?: string } }) => {
    const id = event?.itemId ?? event?.item?.id;
    const item = id ? entries.find(entry => 'id' in entry && entry.id === id) as Item | undefined : undefined;
    if (item?.hasSubmenu) return;
    show(false);
    opener.focus({ preventScroll: true });
  };
  const onEscape = (event: KeyboardEvent) => {
    if (!section || event.key !== 'Escape' || !shown) return;
    event.preventDefault();
    show(false);
    opener.focus({ preventScroll: true });
  };
  if (section) {
    host.addEventListener('keydown', onEscape, true);
    kit.onOpenRequest(() => show(true));
    kit.onEdit(markup => rebuild(markup));
  }
  // The menu's own listeners, again on one rebuilt from edited code.
  const wire = () => {
    // As material marks a left-end menu when it opens it (menu/features/position.js): it grows from its opener's side, up.
    if (kind === 'fab') menu.element.classList.add('mtrl-menu--position-top');
    if (selected && entries.some(entry => 'id' in entry && entry.id === selected)) menu.setSelected(selected);
    if (selected) menu.on?.('select', onSelect);
    if (section) menu.on?.('select', onChoose);
    menu.element.addEventListener('mouseover', onOver);
    menu.element.addEventListener('mouseleave', onLeave);
    menu.element.addEventListener('click', onRow, true);
    menu.element.addEventListener('keydown', onRow, true);
  };
  wire();
  // Its code edited (components/playground): the items, the menu's look and its button's label, read from the markup.
  const rebuild = (markup: string): boolean => {
    const template = document.createElement('template');
    template.innerHTML = markup;
    const element = template.content.querySelector(kind === 'split' ? 'm-split-button' : 'm-menu');
    if (!element) return false;
    showSubmenu(undefined);
    menu.destroy();
    if (kind !== 'split') {
      const attribute = (name: string) => element.getAttribute(name) ?? undefined;
      config = { ...ownConfig, variant: attribute('variant'), color: attribute('color'), dense: element.hasAttribute('dense') } as Partial<MenuConfig>;
      for (const key of ['variant', 'color'] as const) if (!config[key]) delete config[key];
    }
    entries = declared(element, ownEntries);
    menu = build(entries, host);
    wire();
    const label = template.content.querySelector('#menu-trigger');
    if (label && (kind === 'button' || kind === 'format')) { const text = opener.querySelector('.mtrl-button__text'); if (text) text.textContent = label.textContent!.trim(); }
    menu.element.classList.toggle('mtrl-menu--visible', shown);
    menu.element.toggleAttribute('inert', !shown);
    if (shown && submenu) showSubmenu(submenu); else place();
    return true;
  };
  const place = () => {
    if (!active || !host.isConnected) return;
    const element = menu.element;
    // Rects are zoomed with the figure (withFit), styles are not.
    const zoom = (host as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
    const rect = (node: Element) => { const r = node.getBoundingClientRect(); return { top: r.top / zoom, right: r.right / zoom, bottom: r.bottom / zoom, left: r.left / zoom }; };
    // A menu that opens from its button's end stays in the figure's box: the button at the box's end, the box
    // as wide as the menu, so a row of figures centres what it shows (the 3.20.0 post, 2026-12-19).
    if (kind === 'icon' || kind === 'split') Object.assign(host.style, { alignItems: 'flex-end', minWidth: `${Math.max(240, element.offsetWidth)}px` });
    const button = rect(opener), box = rect(host);
    // An absolute offset starts inside the frame's border, a rect outside it.
    const frameBorder = parseFloat(getComputedStyle(host).borderBottomWidth) || 0;
    if (kind === 'fab') Object.assign(element.style, { position: 'absolute', top: 'auto', left: 'auto', bottom: `${box.bottom - frameBorder - button.bottom}px`, right: `${box.right - frameBorder - button.left + 8}px` });
    else Object.assign(element.style, { position: 'absolute', top: `${button.bottom - box.top + 4}px`, bottom: 'auto',
      ...(kind !== 'button' && kind !== 'format' ? { left: 'auto', right: `${box.right - button.right}px` } : { left: `${button.left - box.left}px`, right: 'auto' }) });
    if (inner && openFor) {
      const row = element.querySelector<HTMLElement>(`[data-id="${CSS.escape(openFor)}"]`);
      if (row) {
        row.setAttribute('aria-expanded', 'true');
        // Beside its item, moved up where it would run off the figure's bottom.
        // Read from the layout, which the menu's scale, as it opens, does not move.
        let rowTop = element.offsetTop;
        for (let node: HTMLElement | null = row; node && node !== element; node = node.offsetParent as HTMLElement | null) rowTop += node.offsetTop;
        Object.assign(inner.element.style, { position: 'absolute', left: `${element.offsetLeft + element.offsetWidth + 4}px`, top: `${Math.max(0, Math.min(rowTop - 8, host.clientHeight - inner.element.offsetHeight))}px`, right: 'auto', bottom: 'auto' });
      }
    }
  };
  const observer = new ResizeObserver(() => place());
  observer.observe(host);
  const frame = requestAnimationFrame(() => kit.settle(() => requestAnimationFrame(() => (submenu ? showSubmenu(submenu) : place()))));
  return { element: host, destroy: () => { active = false; clearTimeout(leaveTimer); observer.disconnect(); cancelAnimationFrame(frame); opener.removeEventListener('click', toMenu); for (const [old, timer] of leaving) { clearTimeout(timer); old.destroy(); } inner?.destroy(); menu.destroy(); destroyTrigger(); } };
};

export const define = (): void => {
  const styles = ['progress', 'button', 'icon-button', 'split-button', 'fab', 'menu', 'catalog-menu', SETTLE_STYLES];
  surface('md3-catalog-menu', ['progress', 'button', 'menu'], () => {
    const host = document.createElement('div');
    const trigger = createButton({ text: 'Show menu', variant: 'tonal' });
    const menu = createMenu({ ...menuDefaults, opener: trigger.element, layer: "top" });
    host.append(trigger.element, menu.element);
    return { element: host, destroy: () => { menu.destroy(); trigger.destroy(); } };
  });
  figure('md3-catalog-menu-figure', styles, (options, scene) => openMenu(options, scene as MenuScene));
};
