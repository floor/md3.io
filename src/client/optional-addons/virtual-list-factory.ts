import type { VirtualListOptions } from '../../shared/content/virtual-list';

/** The live list the factory builds in its container. */
export interface VirtualListHandle {
  destroy: () => void;
}

/**
 * The browser shim for the optional Virtual list factory: the build swaps this
 * module for the real package entry when the installed material-addons
 * provides it (scripts/build.ts); otherwise calling it throws, and its callers
 * only run where the add-on is installed.
 */
export function createVirtualList(_config: VirtualListOptions & { container: HTMLElement }): VirtualListHandle {
  throw new Error('material-addons virtual-list is not available in the installed package.');
}
