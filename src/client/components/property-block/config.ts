/** material's RippleConfig (core/compose), which the package does not export. */
type RippleConfig = { duration?: number };

export interface PropertyBlockConfig {
  /** The server-rendered block (render.ts) the component takes over. */
  element: HTMLElement;
  rippleConfig?: RippleConfig;
  componentName?: string;
}

export const defaultConfig = { rippleConfig: { duration: 400 }, componentName: 'property-block' } as const;

export const createPropertyBlockConfig = (config: PropertyBlockConfig): PropertyBlockConfig & typeof defaultConfig =>
  ({ ...defaultConfig, ...config }) as PropertyBlockConfig & typeof defaultConfig;
