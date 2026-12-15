import { renderElement } from 'material/ssr';
import { symbols } from '../shared/icons';
import { renderStyles } from './playground-panel';

type Link = { name: string; href: string; badge?: string };
type Family = { name: string; id: string; href?: string; items: readonly Link[]; expanded?: boolean };
type Entry = Link | Family | { name: string };

const escape = (value: string) => value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);

export const componentDrawerEntries = (entries: readonly (Link | Family)[]): readonly Entry[] =>
  [{ name: 'Components overview', href: '/components/' }, ...entries];

export const drawerHasGroups = (entries: readonly Entry[]): boolean =>
  entries.some(entry => 'items' in entry);

/** Server-rendered expand-all / collapse-all icon button and tooltip for drawers with family groups. */
export function drawerExpandControl(allExpanded: boolean, buttonId = 'site-drawer-expand-all'): string {
  const label = allExpanded ? 'Collapse all' : 'Expand all';
  const icon = allExpanded ? symbols.unfoldLess : symbols.unfoldMore;
  const button = renderElement('m-icon-button', {
    id: buttonId,
    class: 'site-drawer__expand-all',
    variant: 'standard',
    size: 'xs',
    width: 'narrow',
    'aria-label': label,
    icon,
  }, '', renderStyles);
  const tooltip = renderElement('m-tooltip', {
    for: buttonId,
    text: label,
    position: 'bottom',
  }, '', renderStyles);
  return `${button}${tooltip}`;
}

/** A drawer's declaration children: links, families and section headings. */
export function drawerItems(entries: readonly Entry[], path = ''): string {
  const link = ({ name, href, badge }: Link) =>
    `<m-drawer-item href="${escape(href)}" value="${escape(href)}"${badge ? ` badge="${escape(badge)}"` : ''}>${escape(name)}</m-drawer-item>`;
  return entries.map(entry => {
    if ('items' in entry) {
      // Groups start closed, but the one holding the current page and a group marked expanded (the owner, 2026-12-04).
      const destination = entry.href ? ` href="${escape(entry.href)}"` : '';
      const current = entry.href === path || entry.items.some(item => item.href === path);
      return `<m-drawer-item value="${escape(entry.href ?? entry.id)}"${destination}${current || entry.expanded ? ' expanded' : ''}>${escape(entry.name)}${entry.items.map(link).join('')}</m-drawer-item>`;
    }
    if ('href' in entry) return link(entry);
    return `<m-drawer-item type="section">${escape(entry.name)}</m-drawer-item>`;
  }).join('');
}

/** The element uses the standard drawer when its modal attribute is absent. */
export function renderSectionDrawer(path: string, label: string, entries: readonly Entry[]): string {
  const groups = entries.filter((entry): entry is Family => 'items' in entry);
  const allExpanded = groups.length > 0 && groups.every(entry =>
    entry.expanded || entry.href === path || entry.items.some(item => item.href === path));
  const items = drawerItems(entries, path);
  const markup = renderElement('m-drawer', { class: 'site-drawer', open: true, dense: true, value: path, 'aria-label': label }, items, renderStyles);
  // The element builds fresh interactive rows on upgrade. Native links and buttons
  // already tab in document order. CSS hides closed groups before upgrade and
  // exposes every link when scripting is unavailable.
  const drawer = markup
    .replaceAll(/ data-(?:nav-index|parent-id)="[^"]*"| tabindex="0"/g, '')
    .replaceAll('<div part="ripple" class="mtrl-ripple"></div>', '')
    .replaceAll('part="group-items" inert=""', 'part="group-items"')
    + '<script>if (matchMedia("(width < 600px)").matches) document.currentScript.previousElementSibling.removeAttribute("dense");</script>';
  if (!groups.length) return drawer;
  return `<div class="site-drawer-wrap">${drawer}${drawerExpandControl(allExpanded)}</div>`;
}
