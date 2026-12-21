import type { ElementComponent, EventComponent, LifecycleComponent } from 'material/core/compose';
import { CURRENT_ATTRIBUTE } from './constants';
import { currentHref } from './features';
import type { NavigationTabComponent, NavigationTabsComponent, NavigationTabsEvents } from './types';

type Built = ElementComponent & LifecycleComponent & EventComponent<NavigationTabsEvents> & { tabs: NavigationTabComponent[] };

/** The public API, as material's components add theirs last (src/components/tabs/api.ts). */
export const withAPI = (component: Built): NavigationTabsComponent => ({
  ...component,
  getCurrent: () => currentHref(component.element),
  setCurrent(href: string) {
    if (currentHref(component.element) === href) return this;
    for (const tab of component.tabs) {
      if (tab.element.getAttribute('href') === href) tab.element.setAttribute(CURRENT_ATTRIBUTE, 'page');
      else tab.element.removeAttribute(CURRENT_ATTRIBUTE);
    }
    component.emit?.('change', { href });
    return this;
  },
  destroy() {
    for (const tab of component.tabs) tab.ripple.unmount(tab.element);
    component.lifecycle.destroy?.();
  },
}) as NavigationTabsComponent;
