export const parts = { menu: 'm-fab-menu', list: 'm-list[data-fab-items]', count: '[data-fab-count]', additions: 'template[data-fab-additions]' };

// Each choice adds its row first in the list, and the line above counts them.
export function addItems({ menu, list, count, additions }) {
  let added = 0;
  menu.on('select', ({ id }) => {
    const items = list.getAllItems();
    items.unshift({ ...additions.find((addition) => addition.id === id), id: `new-${++added}` });
    list.refresh();
    count.textContent = `${items.length} items`;
  });
}
