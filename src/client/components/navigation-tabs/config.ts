/** material's RippleConfig (core/compose), which the package does not export. */
type RippleConfig = { duration?: number };

export interface NavigationTabsConfig {
  /** The server-rendered bar (render.ts) the component takes over. */
  element: HTMLElement;
  /** A ripple on press, as material's drawer items have (default true). */
  ripple?: boolean;
  rippleConfig?: RippleConfig;
  componentName?: string;
}

export const defaultConfig = { ripple: true, rippleConfig: { duration: 400 }, componentName: 'navigation-tabs' } as const;

export const createNavigationTabsConfig = (config: NavigationTabsConfig): NavigationTabsConfig & typeof defaultConfig =>
  ({ ...defaultConfig, ...config }) as NavigationTabsConfig & typeof defaultConfig;
