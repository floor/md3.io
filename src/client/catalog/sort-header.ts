import { createSortHeaderDemo } from './sort-header-demo';
export const define = (visual: Element): (() => void) => {
  const table = createSortHeaderDemo({ label: 'Stock', onSort: () => {} }, [{ item: 'Lamp', value: 12 }, { item: 'Chair', value: 4 }], 'Shop inventory');
  visual.replaceChildren(table.element);
  return () => table.destroy();
};
