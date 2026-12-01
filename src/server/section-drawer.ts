import { renderElement } from 'material/ssr';
import { renderStyles } from './playground-panel';

type Link = { name: string; href: string; badge?: string };
type Family = { name: string; id: string; href?: string; items: readonly Link[] };
type Entry = Link | Family | { name: string };

const escape = (value: string) => value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);

export const componentDrawerEntries = (entries: readonly (Link | Family)[]): readonly Entry[] =>
  [{ name: 'Components overview', href: '/components/' }, ...entries];

/** A drawer's declaration children: links, families and section headings. */
export function drawerItems(entries: readonly Entry[]): string {
  const link = ({ name, href, badge }: Link) =>
    `<m-drawer-item href="${escape(href)}" value="${escape(href)}"${badge ? ` badge="${escape(badge)}"` : ''}>${escape(name)}</m-drawer-item>`;
  return entries.map(entry => {
    if ('items' in entry) {
      // Every section starts open (the owner, 2026-11-29).
      const destination = entry.href ? ` href="${escape(entry.href)}"` : '';
      return `<m-drawer-item value="${escape(entry.href ?? entry.id)}"${destination} expanded>${escape(entry.name)}${entry.items.map(link).join('')}</m-drawer-item>`;
    }
    if ('href' in entry) return link(entry);
    return `<m-drawer-item type="section">${escape(entry.name)}</m-drawer-item>`;
  }).join('');
}

/** The element uses the standard drawer when its modal attribute is absent. */
export function renderSectionDrawer(path: string, label: string, entries: readonly Entry[]): string {
  const items = drawerItems(entries);
  const markup = renderElement('m-drawer', { class: 'site-drawer', open: true, dense: true, value: path, 'aria-label': label }, items, renderStyles);
  // The element builds fresh interactive rows on upgrade. Native links and buttons
  // already tab in document order. CSS hides closed groups before upgrade and
  // exposes every link when scripting is unavailable.
  return markup
    .replaceAll(/ data-(?:nav-index|parent-id)="[^"]*"| tabindex="0"/g, '')
    .replaceAll('<div part="ripple" class="mtrl-ripple"></div>', '')
    .replaceAll('part="group-items" inert=""', 'part="group-items"');
}
