// The navigation tabs' class names, as material's components keep theirs (src/components/tabs/constants.ts).
export const NAVIGATION_TABS_CLASSES = {
  ROOT: 'navigation-tabs',
  TAB: 'navigation-tabs__tab',
  INDICATOR: 'navigation-tabs__indicator',
  LABEL: 'navigation-tabs__label',
  /** Set while the bar sits stuck under the header with the page scrolled past it (site-content.ts). */
  STUCK: 'data-stuck',
} as const;

/** The tab that shows the current page carries this attribute. */
export const CURRENT_ATTRIBUTE = 'aria-current';
