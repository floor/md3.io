// Native Color and Style menus; Contrast and Direction are the Style menu’s submenus.
import 'material/elements/css/menu';
import 'material/elements/css/icon-button';
import menuCss from 'material/elements/css/menu.css' with { type: 'text' };
import { defineIconButton, defineMenu, registerStyles } from 'material/elements';
import { THEME_COLORS, THEME_STYLES, THEME_CONTRASTS, DIRECTION_KEY, resolveTheme, isMoreColor } from '../../shared/theme-choice';
import type { Appearance } from '../site/appearance';
// Until material 3.17.0 (floor/material#816, FLO-1942): a dense item's second line at body-small, as the
// owner asked twice (2026-12-03). The menu's own sheet, registered again through material's registerStyles
// with this one rule, before any menu is made; remove it with the bump.
registerStyles({ menu: `${menuCss}\n.mtrl-menu--dense .mtrl-menu__item-supporting{font-size:12px;line-height:16px;letter-spacing:.4px}` });
defineIconButton(); defineMenu();
type MenuHost = HTMLElement & { show(): void; hide(): void };
type Picker = 'color' | 'theme';
const menus = new Map<Picker, MenuHost>();
const check = document.querySelector<HTMLTemplateElement>('#theme-menu-template')?.dataset.check ?? '';
export function themeMenu(picker: Picker, onSelect: (choice: Partial<Appearance>) => void, onOpen: (open: boolean) => void): MenuHost | null {
  if (menus.has(picker)) return menus.get(picker)!;
  const template = document.querySelector<HTMLTemplateElement>(`#${picker}-menu-template`);
  const made = template?.content.firstElementChild?.cloneNode(true) as MenuHost | undefined;
  if (!template || !made) return null;
  // Compact from 600px; a phone's rows are material's regular 48px, the touch target M3 asks for (the owner, 2026-12-04).
  if (matchMedia('(width < 600px)').matches) made.removeAttribute('dense');
  template.after(made); menus.set(picker, made);
  // The button is filled while its menu is open, as M3's selected icons.
  const button = document.querySelector<HTMLElement>(`#${picker}-picker`);
  const outlined = button?.getAttribute('icon');
  const fill = (open: boolean) => { const icon = open ? template.dataset.filled : outlined; if (icon) button?.setAttribute('icon', icon); };
  made.addEventListener('open', event => {
    if (event.target !== made) return;
    for (const other of menus.values()) if (other !== made) other.hide();
    markTheme(document.documentElement.dataset.siteTheme ?? 'baseline'); fill(true); onOpen(true);
  });
  made.addEventListener('close', event => { if (event.target === made) { fill(false); onOpen(false); } });
  made.addEventListener('select', event => {
    const [kind, value] = ((event as CustomEvent<{ value?: string }>).detail?.value ?? '').split(':');
    // A color keeps the style, but Monochrome, the same for every color, gives way to Baseline so the
    // color shows (the owner, 2026-12-03; until then a color kept Monochrome too).
    if (kind === 'color' && THEME_COLORS.some(c => c.id === value)) onSelect(document.documentElement.dataset.themeStyle === 'monochrome' ? { color: value, style: 'baseline' } : { color: value });
    if (kind === 'style' && THEME_STYLES.some(s => s.id === value)) onSelect({ style: value });
    if (kind === 'contrast' && THEME_CONTRASTS.includes(value as never)) onSelect({ contrast: value as Appearance['contrast'] });
    if (kind === 'direction' && (value === 'ltr' || value === 'rtl')) setDirection(value);
  });
  return made;
}
/** The page's direction, at once and on every later page (the head script reads it before the first paint). */
function setDirection(direction: 'ltr' | 'rtl'): void {
  if (direction === 'rtl') document.documentElement.dir = 'rtl'; else document.documentElement.removeAttribute('dir');
  try { localStorage.setItem(DIRECTION_KEY, direction); } catch { /* This page only, without storage. */ }
  markTheme(document.documentElement.dataset.siteTheme ?? 'baseline');
}
export function markTheme(theme: string): void {
  const choice = resolveTheme({ theme, contrast: document.documentElement.dataset.themeContrast });
  const rtl = document.documentElement.dir === 'rtl';
  const set = (item: Element, key: string, value: string | null) => {
    if (value === null) { if (item.hasAttribute(key)) item.removeAttribute(key); }
    else if (item.getAttribute(key) !== value) item.setAttribute(key, value);
  };
  for (const menu of menus.values()) for (const item of menu.querySelectorAll('m-menu-item')) {
    const value = item.getAttribute('value') ?? '';
    if (value === 'group-contrast') {
      set(item, 'supporting-text', choice.contrast[0]!.toUpperCase()+choice.contrast.slice(1));
      continue;
    }
    if (value === 'group-direction') {
      set(item, 'supporting-text', rtl ? 'Right to left' : 'Left to right');
      continue;
    }
    if (value === 'direction:ltr' || value === 'direction:rtl') {
      set(item, 'icon', (value === 'direction:rtl') === rtl ? check : null);
      continue;
    }
    if (value === 'group-more') {
      const color = THEME_COLORS.find(c => c.id === choice.color)!;
      set(item, 'supporting-text', isMoreColor(color) ? color.label : null);
      continue;
    }
    const [kind, id] = value.split(':');
    if (!['color', 'style', 'contrast'].includes(kind!)) continue;
    const selected = id === choice[kind as 'color' | 'style' | 'contrast'];
    if (kind === 'color') {
      const color = THEME_COLORS.find(c => c.id === id)!;
      set(item, 'icon', `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="${color.seed}"/>${selected ? '<path d="m7 12 3 3 7-7" fill="none" stroke="white" stroke-width="2"/>' : ''}</svg>`);
    } else if (kind === 'contrast') set(item, 'icon', selected ? check : null);
    set(item, 'disabled', kind === 'style' && choice.color !== 'purple' && (id === 'rainbow' || id === 'fruit-salad') ? '' : null);
  }
  // The chosen style is the menu's selected item, drawn on its container color, with no check before it
  // (the owner, 2026-12-03): no icon comes or goes, so the menu keeps one width.
  (menus.get('theme') as (MenuHost & { component?: { setSelected(id: string): void } | null }) | undefined)?.component?.setSelected(`style:${choice.style}`);
}
