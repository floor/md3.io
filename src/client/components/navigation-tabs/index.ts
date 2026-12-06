/**
 * @module NavigationTabs
 *
 * A page family's tab bar: a component's Overview, Develop and Accessibility, the specs pages' Overview and
 * Matrix. Each tab is a link, drawn as material's drawer item (the owner, 2026-11-27): a pill indicator that
 * grows in on the current page, a state layer on hover, focus and press, and material's ripple.
 * The server renders it (render.ts); createNavigationTabs takes it over in the browser.
 */
import createNavigationTabs from './navigation-tabs';
export { createNavigationTabs, createNavigationTabs as default };
export { NAVIGATION_TABS_CLASSES } from './constants';
export type { NavigationTabsConfig } from './config';
export type { NavigationTab, NavigationTabsComponent, NavigationTabsEvents } from './types';
