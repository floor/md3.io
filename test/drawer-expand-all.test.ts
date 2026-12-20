import { describe, expect, test } from 'bun:test';
import { renderSectionDrawer } from '../src/server/section-drawer';
import { symbols } from '../src/shared/icons';
import { toggleDrawerExpandAll, type ExpandableDrawer } from '../src/client/site/drawer-expand';

const sampleFamilies = [
  { name: 'Components overview', href: '/components/' },
  {
    name: 'Buttons',
    id: 'buttons',
    items: [
      { name: 'Button', href: '/components/button/' },
      { name: 'Icon button', href: '/components/icon-button/' },
    ],
  },
  {
    name: 'Sheets',
    id: 'sheets',
    items: [
      { name: 'Bottom sheet', href: '/components/bottom-sheet/' },
      { name: 'Side sheet', href: '/components/side-sheet/' },
    ],
  },
] as const;

describe('section drawer expand-all / collapse-all', () => {
  test('renders the expand-all button and tooltip inside .site-drawer-wrap only when entries have family groups', () => {
    const withGroups = renderSectionDrawer('/components/button/', 'Component list', sampleFamilies);
    expect(withGroups).toContain('class="site-drawer-wrap"');
    expect(withGroups).toContain('class="site-drawer__expand-all"');
    expect(withGroups).toContain('size="xs"');
    expect(withGroups).toContain('aria-label="Expand all"');
    expect(withGroups).toContain('text="Expand all"');
    expect(withGroups.indexOf('</m-drawer>')).toBeLessThan(withGroups.indexOf('site-drawer__expand-all'));

    const flat = renderSectionDrawer('/develop/', 'Develop links', [
      { name: 'Develop overview', href: '/develop/' },
      { name: 'Installation', href: '/develop/installation/' },
    ]);
    expect(flat).not.toContain('site-drawer-wrap');
    expect(flat).not.toContain('site-drawer__expand-all');
  });

  test('renders Collapse all on the first frame when every group starts expanded', () => {
    const allOpen = renderSectionDrawer('/components/', 'Component list', [
      { name: 'Components overview', href: '/components/' },
      {
        name: 'Buttons',
        id: 'buttons',
        expanded: true,
        items: [{ name: 'Button', href: '/components/button/' }],
      },
    ]);
    expect(allOpen).toContain('aria-label="Collapse all"');
    expect(allOpen).toContain('text="Collapse all"');
  });

  test('toggleDrawerExpandAll opens every group, then collapses all except the current page group', () => {
    interface MockDrawerItem {
      localName: string;
      children: MockDrawerItem[];
      getAttribute(name: string): string | null;
      hasAttribute(name: string): boolean;
      setAttribute(name: string, value: string): void;
      removeAttribute(name: string): void;
    }
    const makeItem = (attrs: Record<string, string>, children: MockDrawerItem[] = []): MockDrawerItem => {
      const map = new Map(Object.entries(attrs));
      return {
        localName: 'm-drawer-item',
        children,
        getAttribute: (name: string) => map.get(name) ?? null,
        hasAttribute: (name: string) => map.has(name),
        setAttribute: (name: string, value: string) => { map.set(name, value); },
        removeAttribute: (name: string) => { map.delete(name); },
      };
    };

    const buttonsGroup = makeItem({ value: 'buttons', expanded: '' }, [
      makeItem({ href: '/components/button/', value: '/components/button/' }),
    ]);
    const sheetsGroup = makeItem({ value: 'sheets' }, [
      makeItem({ href: '/components/side-sheet/', value: '/components/side-sheet/' }),
    ]);
    const expanded = new Set<string>(['buttons']);
    const drawer = {
      value: '/components/button/',
      children: [makeItem({ href: '/components/', value: '/components/' }), buttonsGroup, sheetsGroup],
      getAttribute: (name: string) => (name === 'value' ? '/components/button/' : null),
      expandSection: (id: string) => { expanded.add(id); },
      collapseSection: (id: string) => { expanded.delete(id); },
      isSectionExpanded: (id: string) => expanded.has(id),
    } as unknown as ExpandableDrawer;

    const btnAttrs = new Map<string, string>();
    const tipAttrs = new Map<string, string>();
    const button = {
      getAttribute: (n: string) => btnAttrs.get(n) ?? null,
      setAttribute: (n: string, v: string) => { btnAttrs.set(n, v); },
    } as unknown as HTMLElement;
    const tooltip = {
      getAttribute: (n: string) => tipAttrs.get(n) ?? null,
      setAttribute: (n: string, v: string) => { tipAttrs.set(n, v); },
    } as unknown as HTMLElement;

    // Click 1: some closed -> expand all
    expect(toggleDrawerExpandAll(drawer, button, tooltip)).toBe(true);
    expect([...expanded].sort()).toEqual(['buttons', 'sheets']);
    expect(btnAttrs.get('aria-label')).toBe('Collapse all');
    expect(btnAttrs.get('icon')).toBe(symbols.unfoldLess);
    expect(tipAttrs.get('text')).toBe('Collapse all');

    // Click 2: all open -> collapse all except the current page's group (buttons)
    expect(toggleDrawerExpandAll(drawer, button, tooltip)).toBe(false);
    expect([...expanded]).toEqual(['buttons']);
    expect(buttonsGroup.hasAttribute('expanded')).toBe(true);
    expect(sheetsGroup.hasAttribute('expanded')).toBe(false);
    expect(btnAttrs.get('aria-label')).toBe('Expand all');
    expect(btnAttrs.get('icon')).toBe(symbols.unfoldMore);
    expect(tipAttrs.get('text')).toBe('Expand all');
  });
});
