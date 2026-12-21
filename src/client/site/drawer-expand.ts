// Expand-all / collapse-all toggle for section drawers with family groups.
// Uses only m-drawer's public methods/events and m-drawer-item's expanded attribute.
import { symbols } from '../../shared/icons';

export type ExpandableDrawer = HTMLElement & {
  value?: string;
  expandSection?(id: string): void;
  collapseSection?(id: string): void;
  isSectionExpanded?(id: string): boolean;
};

/** Direct m-drawer-item children that hold nested m-drawer-item links (a family group). */
export function drawerGroups(drawer: Element): HTMLElement[] {
  return Array.from(drawer.children).filter(
    (child): child is HTMLElement =>
      child.localName === 'm-drawer-item'
      && Array.from(child.children).some(nested => nested.localName === 'm-drawer-item'),
  );
}

/** Whether a family group is currently expanded (via public method or reflected attribute). */
export function isGroupExpanded(drawer: ExpandableDrawer, group: Element): boolean {
  const id = group.getAttribute('value') ?? '';
  if (id && typeof drawer.isSectionExpanded === 'function') return drawer.isSectionExpanded(id);
  return group.hasAttribute('expanded');
}

/** True when the drawer has at least one group and every group is expanded. */
export function isDrawerAllExpanded(drawer: ExpandableDrawer): boolean {
  const groups = drawerGroups(drawer);
  return groups.length > 0 && groups.every(group => isGroupExpanded(drawer, group));
}

/** Whether a family group holds the current page's href. */
export function groupHoldsCurrent(group: Element, currentHref: string): boolean {
  if (!currentHref) return false;
  if (group.getAttribute('href') === currentHref) return true;
  return Array.from(group.children).some(
    child => child.localName === 'm-drawer-item' && child.getAttribute('href') === currentHref,
  );
}

/** Sync the icon button and its tooltip to the drawer's live expanded state. */
export function syncDrawerExpandButton(
  drawer: ExpandableDrawer,
  button: HTMLElement | null,
  tooltip?: HTMLElement | null,
): boolean {
  const allExpanded = isDrawerAllExpanded(drawer);
  if (!button) return allExpanded;
  const label = allExpanded ? 'Collapse all' : 'Expand all';
  const icon = allExpanded ? symbols.unfoldLess : symbols.unfoldMore;
  if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
  if (button.getAttribute('icon') !== icon) button.setAttribute('icon', icon);
  if (tooltip && tooltip.getAttribute('text') !== label) tooltip.setAttribute('text', label);
  return allExpanded;
}

/** Toggle all groups: expand every group if any is closed, otherwise collapse all except the current page's group. */
export function toggleDrawerExpandAll(
  drawer: ExpandableDrawer,
  button: HTMLElement | null,
  tooltip?: HTMLElement | null,
): boolean {
  const groups = drawerGroups(drawer);
  if (!groups.length) return false;
  const allExpanded = isDrawerAllExpanded(drawer);
  const currentHref = drawer.value || drawer.getAttribute('value') || (typeof location !== 'undefined' ? location.pathname : '');
  for (const group of groups) {
    const id = group.getAttribute('value') ?? '';
    if (allExpanded) {
      if (groupHoldsCurrent(group, currentHref)) continue;
      if (id) drawer.collapseSection?.(id);
      group.removeAttribute('expanded');
    } else {
      if (id) drawer.expandSection?.(id);
      group.setAttribute('expanded', '');
    }
  }
  return syncDrawerExpandButton(drawer, button, tooltip);
}

/** Wire an expand-all header button to its sibling m-drawer.site-drawer inside a container. */
export function wireDrawerExpandAll(container: ParentNode | null | undefined): void {
  if (!container) return;
  const button = container.querySelector<HTMLElement>('.site-drawer__expand-all');
  const drawer = container.querySelector<ExpandableDrawer>('m-drawer.site-drawer');
  if (!button || !drawer) return;
  const id = button.getAttribute('id');
  const tooltip = id ? container.querySelector<HTMLElement>(`m-tooltip[for="${CSS.escape(id)}"]`) : null;
  const sync = () => {
    const currentDrawer = container.querySelector<ExpandableDrawer>('m-drawer.site-drawer');
    if (currentDrawer) syncDrawerExpandButton(currentDrawer, button, tooltip);
  };
  if (!button.dataset.expandWired) {
    button.dataset.expandWired = 'true';
    button.addEventListener('click', () => {
      const currentDrawer = container.querySelector<ExpandableDrawer>('m-drawer.site-drawer');
      if (currentDrawer) toggleDrawerExpandAll(currentDrawer, button, tooltip);
    });
  }
  if (!drawer.dataset.expandEventsWired) {
    drawer.dataset.expandEventsWired = 'true';
    const onDrawerChange = () => {
      const host = drawer.parentElement;
      if (!host) return;
      const hostButton = host.querySelector<HTMLElement>('.site-drawer__expand-all');
      const hostId = hostButton?.getAttribute('id');
      const hostTip = hostId ? host.querySelector<HTMLElement>(`m-tooltip[for="${CSS.escape(hostId)}"]`) : null;
      syncDrawerExpandButton(drawer, hostButton, hostTip);
    };
    drawer.addEventListener('expand', onDrawerChange);
    drawer.addEventListener('collapse', onDrawerChange);
  }
  sync();
}
