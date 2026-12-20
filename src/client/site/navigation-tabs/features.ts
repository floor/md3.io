import { createBase, withRipple, type BaseComponent, type ElementComponent, type LifecycleComponent } from 'material/core/compose';
import { CURRENT_ATTRIBUTE, NAVIGATION_TABS_CLASSES } from './constants';
import type { NavigationTabsConfig } from './config';
import type { NavigationTabComponent } from './types';

/**
 * Takes over the server-rendered bar, as material's elements take over their server markup: the component's
 * element is the existing <nav>, never a new one.
 */
export const withAdoptedElement = (config: NavigationTabsConfig) => <T extends BaseComponent>(component: T): T & ElementComponent => ({
  ...component,
  element: config.element,
  addClass(...classes: string[]) { config.element.classList.add(...classes); return this; },
  destroy() { /* the page owns the markup: nothing to remove */ },
});

/** Each tab, with material's ripple: its container fills the tab and clips the wave to the pill. */
export const withTabs = (config: NavigationTabsConfig) => <T extends ElementComponent & Partial<LifecycleComponent>>(component: T): T & { tabs: NavigationTabComponent[] } => {
  const tabs = [...component.element.querySelectorAll<HTMLElement>(`.${NAVIGATION_TABS_CLASSES.TAB}`)].map(element =>
    withRipple(config)({ ...createBase({ ...config, componentName: 'navigation-tab' }), element, addClass() { return this; }, destroy() {} }) as NavigationTabComponent);
  return { ...component, tabs };
};

export const currentHref = (element: HTMLElement): string | null =>
  element.querySelector(`.${NAVIGATION_TABS_CLASSES.TAB}[${CURRENT_ATTRIBUTE}]`)?.getAttribute('href') ?? null;
