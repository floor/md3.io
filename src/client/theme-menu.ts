// One native menu, with named Color, Style and Contrast submenus.
import 'material/elements/css/menu';
import 'material/elements/css/icon-button';
import { defineIconButton, defineMenu } from 'material/elements';
import { THEME_COLORS, THEME_STYLES, THEME_CONTRASTS, resolveTheme } from '../shared/theme-choice';
import type { Appearance } from './appearance';
defineIconButton(); defineMenu();
type MenuHost = HTMLElement & { show(): void; hide(): void };
let menu: MenuHost | null = null;
const check = document.querySelector<HTMLTemplateElement>('#theme-menu-template')?.dataset.check ?? '';
export function themeMenu(onSelect: (choice: Partial<Appearance>) => void, onOpen: (open: boolean) => void): MenuHost | null {
  if (menu) return menu;
  const template = document.querySelector<HTMLTemplateElement>('#theme-menu-template');
  const made = template?.content.firstElementChild?.cloneNode(true) as MenuHost | undefined;
  if (!template || !made) return null;
  template.after(made); menu = made;
  made.addEventListener('open', () => { markTheme(document.documentElement.dataset.siteTheme ?? 'baseline'); onOpen(true); });
  made.addEventListener('close', () => onOpen(false));
  made.addEventListener('select', event => {
    const [kind, value] = ((event as CustomEvent<{ value?: string }>).detail?.value ?? '').split(':');
    if (kind === 'color' && THEME_COLORS.some(c => c.id === value)) onSelect({ color: value });
    if (kind === 'style' && THEME_STYLES.some(s => s.id === value)) onSelect({ style: value });
    if (kind === 'contrast' && THEME_CONTRASTS.includes(value as never)) onSelect({ contrast: value as Appearance['contrast'] });
  });
  return menu;
}
export function markTheme(theme: string): void {
  const choice = resolveTheme({ theme, contrast: document.documentElement.dataset.themeContrast });
  const set = (item: Element, key: string, value: string | null) => {
    if (value === null) { if (item.hasAttribute(key)) item.removeAttribute(key); }
    else if (item.getAttribute(key) !== value) item.setAttribute(key, value);
  };
  for (const item of menu?.querySelectorAll('m-menu-item') ?? []) {
    const value = item.getAttribute('value') ?? '';
    if (value.startsWith('group-')) {
      const kind = value.slice(6);
      set(item, 'supporting-text', kind === 'color' ? THEME_COLORS.find(c => c.id === choice.color)!.label
        : kind === 'style' ? THEME_STYLES.find(s => s.id === choice.style)!.label : choice.contrast[0]!.toUpperCase()+choice.contrast.slice(1));
      continue;
    }
    const [kind, id] = value.split(':');
    const selected = id === choice[kind as 'color' | 'style' | 'contrast'];
    if (kind === 'color') {
      const color = THEME_COLORS.find(c => c.id === id)!;
      set(item, 'icon', `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="${color.seed}"/>${selected ? '<path d="m7 12 3 3 7-7" fill="none" stroke="white" stroke-width="2"/>' : ''}</svg>`);
    } else set(item, 'icon', selected ? check : null);
    set(item, 'disabled', kind === 'style' && choice.color !== 'purple' && (id === 'rainbow' || id === 'fruit-salad') ? '' : null);
  }
}
