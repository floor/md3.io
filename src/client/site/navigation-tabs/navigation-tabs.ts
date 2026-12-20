import { createBase, pipe, withEvents, withLifecycle } from 'material/core/compose';
import { withAPI } from './api';
import { createNavigationTabsConfig, type NavigationTabsConfig } from './config';
import { withAdoptedElement, withTabs } from './features';
import type { NavigationTabsComponent, NavigationTabsEvents } from './types';

/**
 * Creates the navigation tabs on their server-rendered bar (render.ts), following material's component
 * pattern (src/components/tabs/tabs.ts): a pipe of features over createBase, the API last.
 *
 * @example
 * const tabs = createNavigationTabs({ element: document.querySelector('.navigation-tabs')! });
 * tabs.setCurrent('/components/button/develop/');
 */
const createNavigationTabs = (config: NavigationTabsConfig): NavigationTabsComponent => {
  const base = createNavigationTabsConfig(config);
  return pipe(
    createBase,
    withEvents<NavigationTabsEvents>(),
    withAdoptedElement(base),
    withTabs(base),
    withLifecycle(),
    withAPI,
  )(base) as NavigationTabsComponent;
};

export default createNavigationTabs;
