// The navigation tabs: a page family's tab bar (a component's Overview, Develop, Accessibility; the specs
// pages' Overview and Matrix). Rendered on the server; ./index.ts adds the press ripple in the browser.
// Each tab behaves visually as a drawer item (the owner, 2026-11-27): a full pill indicator that grows in
// when the tab becomes current, a state layer on hover, focus and press, and a ripple.

export type NavigationTab = {
  href: string;
  label: string;
  /** The icon's markup, already rendered. */
  icon?: string;
  current?: boolean;
};

const escape = (value: string) => value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);

export function renderNavigationTabs(label: string, tabs: readonly NavigationTab[]): string {
  const items = tabs.map(tab => `<a class="navigation-tabs__tab" href="${escape(tab.href)}"${tab.current ? ' aria-current="page"' : ''}>`
    + `<span class="navigation-tabs__indicator" aria-hidden="true"></span>${tab.icon ?? ''}<span class="navigation-tabs__label">${escape(tab.label)}</span></a>`).join('');
  return `<nav class="navigation-tabs" aria-label="${escape(label)}">${items}</nav>`;
}
