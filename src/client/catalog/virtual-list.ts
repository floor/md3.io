// The Virtual list card: no element and no server rendering, so the card's
// sized host (src/server/catalog.ts) is filled with the live factory list
// when the card is seen. The factory is loaded on demand, so a package
// without it never breaks the bundle.
import { virtualListItems } from '../../shared/content/virtual-list';

export const define = (visual: Element): (() => void) => {
  const host = visual.querySelector<HTMLElement>('.catalog-virtual-list-host') ?? visual;
  const container = document.createElement('div');
  container.style.height = '240px';
  host.replaceChildren(container);
  let destroyed = false;
  let list: { destroy: () => void } | undefined;
  void import('material-addons/virtual-list').then(({ createVirtualList }) => {
    if (destroyed) return;
    list = createVirtualList({ container, ariaLabel: 'Contacts', variant: 'segmented', items: virtualListItems(1000) });
  }).catch(() => { /* The installed package has no Virtual list: the sized host stays. */ });
  return () => { destroyed = true; list?.destroy(); };
};
