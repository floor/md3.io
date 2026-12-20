// The Virtual list card: no element and no server rendering, so the card's
// sized host (src/server/catalog.ts) is filled with the live factory list
// when the card is seen.
import { createVirtualList, type VirtualListHandle } from '../optional-addons/virtual-list-factory';
import { virtualListItems } from '../../shared/content/virtual-list';

export const define = (visual: Element): (() => void) => {
  const host = visual.querySelector<HTMLElement>('.catalog-virtual-list-host') ?? visual;
  const container = document.createElement('div');
  container.style.height = '240px';
  host.replaceChildren(container);
  let list: VirtualListHandle | undefined;
  try {
    list = createVirtualList({ container, ariaLabel: 'Contacts', variant: 'segmented', items: virtualListItems(1000) });
  } catch {
    // The installed package has no Virtual list: its Coming soon card stands as drawn.
  }
  return () => list?.destroy();
};
