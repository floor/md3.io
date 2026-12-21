// The Virtual list card: no element and no server rendering, so the card's
// sized host (src/server/catalog.ts) is filled with the live factory list
// when the card is seen.
import { createVirtualList } from '../optional-addons/virtual-list-factory';
import { virtualListItems } from '../../shared/content/virtual-list';

export const define = (visual: Element): (() => void) | void => {
  const host = visual.querySelector<HTMLElement>('.catalog-virtual-list-host');
  if (!host) return;
  const container = document.createElement('div');
  container.style.width = '100%';
  container.style.height = '168px';
  host.replaceChildren(container);
  const list = createVirtualList({ container, ariaLabel: 'Contacts', variant: 'segmented', item: { height: 72 }, items: virtualListItems(1000) });
  return () => list.destroy();
};
