import type { ComponentSlug } from '../shared/components';

// Family labels follow https://m3.material.io/components (read 2026-11-30). Their members use md3.io slugs.
// Segmented buttons is on that page; material has no such component, so it is not listed.
const families = [
  { id: 'buttons', name: 'Buttons', slugs: ['button-group', 'button', 'extended-fab', 'fab-menu', 'fab', 'icon-button', 'split-button'] },
  { id: 'date-time-pickers', name: 'Date & time pickers', slugs: ['datepicker', 'timepicker'] },
  { id: 'loading-progress', name: 'Loading & progress', slugs: ['loading-indicator', 'progress'] },
  { id: 'navigation', name: 'Navigation', slugs: ['navigation-drawer', 'navigation-bar', 'navigation-rail'] },
  { id: 'sheets', name: 'Sheets', slugs: ['bottom-sheet', 'side-sheet'] },
] as const satisfies readonly { id: string; name: string; slugs: readonly ComponentSlug[] }[];

const familyBySlug = new Map<string, (typeof families)[number]>(
  families.flatMap(family => family.slugs.map(slug => [slug, family] as const)),
);
export const componentFamilyOf = (slug: string) => familyBySlug.get(slug);

const buttonOrder: readonly string[] = families[0].slugs;
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'en');
export function componentDirectory<T extends { slug: string; name: string; href: string }>(items: readonly T[]) {
  const sorted = [...items].sort(byName);
  const sections = families.map(({ id, name }) => ({
    id, name, items: sorted.filter(item => componentFamilyOf(item.slug)?.id === id)
      // Buttons follow the family's own order, as the M3 overview lists them.
      .sort((a, b) => id === 'buttons' ? buttonOrder.indexOf(a.slug) - buttonOrder.indexOf(b.slug) : 0),
  })).filter(section => section.items.length);
  const others = sorted.filter(item => !componentFamilyOf(item.slug));
  return {
    entries: [...sections, ...others].sort(byName),
    sections: [...sections, { id: 'other', name: 'All other components', items: others }],
  };
}
