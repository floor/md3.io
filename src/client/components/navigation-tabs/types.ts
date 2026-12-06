import type { ElementComponent, EventComponent, LifecycleComponent, RippleComponent } from 'material/core/compose';

/** One tab: a link to a page of the family. */
export interface NavigationTab {
  href: string;
  label: string;
  /** The icon's markup, already rendered (the server's icon()). */
  icon?: string;
  current?: boolean;
}

export interface NavigationTabsEvents {
  /** The current tab moved to another page. */
  change: (event: { href: string }) => void;
}

/** A tab once the bar is created: its link, with material's ripple. */
export type NavigationTabComponent = ElementComponent & Partial<LifecycleComponent> & RippleComponent;

export interface NavigationTabsComponent extends ElementComponent, LifecycleComponent, EventComponent<NavigationTabsEvents> {
  tabs: NavigationTabComponent[];
  /** The current tab's href, or null. */
  getCurrent(): string | null;
  /** Marks the tab linking to `href` as the current page; the indicator grows in on it. */
  setCurrent(href: string): this;
}
