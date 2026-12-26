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
import 'material/elements/css/split-button';
import { menuDefaults } from './defaults';
import { runMenuApp } from './menu-app';
import { declared, menuOver } from './menu-over';
import { figure, surface } from './surface';
import { SETTLE_STYLES, surfaceKit } from '../playground/surface';
import { registerStyles } from 'material/elements';

// The menu in the page: its box positioned against the surface (a transform makes it the reference
// for the menu's fixed position), the surface as tall as the menu.
registerStyles({
  'catalog-menu': '.catalog-menu{position:relative;transform:translateZ(0);min-height:248px;min-width:240px;display:flex;flex-direction:column;align-items:flex-start}'
    + '.catalog-menu--format{min-height:560px;min-width:620px}.catalog-menu--split{min-height:300px}'
    + '.catalog-menu--icon,.catalog-menu--split{align-items:flex-end;min-width:260px}'
    // Over an app (menu-over.ts): the whole screen, where only the menu takes presses.
    + '.catalog-menu-over{position:absolute;inset:0;pointer-events:none}.catalog-menu-over>.mtrl-menu--visible{pointer-events:auto}',
});

import type { Entries, Item, MenuScene } from '../../shared/content/menu-properties';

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
  if (kind === 'split') {
    const split = createSplitButton(rest as never);
    host.append(split.element);
    opener = split.trailingElement;
    destroyTrigger = () => split.destroy();
  } else {
    const trigger = component === 'icon-button' ? createIconButton(control as never) : createButton(control as never);
    host.append(trigger.element);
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
  // A property section's menu (playground): it opens and closes with material's transitions,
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
    if (selected && entries.some(entry => 'id' in entry && entry.id === selected)) menu.setSelected(selected);
    if (selected) menu.on?.('select', onSelect);
    if (section) menu.on?.('select', onChoose);
    menu.element.addEventListener('mouseover', onOver);
    menu.element.addEventListener('mouseleave', onLeave);
    menu.element.addEventListener('click', onRow, true);
    menu.element.addEventListener('keydown', onRow, true);
  };
  wire();
  // Its code edited (playground): the items, the menu's look and its button's label, read from the markup.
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
    // as wide as the menu, so its block centres what it shows (the 3.20.0 post, 2026-12-19).
    if (kind === 'icon' || kind === 'split') Object.assign(host.style, { alignItems: 'flex-end', minWidth: `${element.offsetWidth}px` });
    const button = rect(opener), box = rect(host);
    Object.assign(element.style, { position: 'absolute', top: `${button.bottom - box.top + 4}px`, bottom: 'auto',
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

export const define = (visual?: Element): void | (() => void) => {
  const styles = ['progress', 'button', 'icon-button', 'split-button', 'menu', 'catalog-menu', SETTLE_STYLES];
  surface('md3-catalog-menu', ['progress', 'button', 'menu'], () => {
    const host = document.createElement('div');
    const trigger = createButton({ text: 'Show menu', variant: 'tonal' });
    const menu = createMenu({ ...menuDefaults, opener: trigger.element, layer: "top" });
    host.append(trigger.element, menu.element);
    return { element: host, destroy: () => { menu.destroy(); trigger.destroy(); } };
  });
  figure('md3-catalog-menu-figure', styles, (options, scene) => (scene.kind === 'app' ? menuOver : openMenu)(options, scene as MenuScene));
  const scene = visual?.querySelector<HTMLElement>('[data-menu-app]');
  if (!scene) return;
  void import('./scaffold').then(screen => screen.define(scene));
  void import('./app-bar').then(bar => bar.define());
  void import('./icon-button').then(button => button.define(visual));
  if (scene.querySelector('m-list')) void import('./list').then(list => list.define());
  if (scene.querySelector('m-text-field')) void import('./text-field').then(field => field.define());
  return runMenuApp(scene);
};
