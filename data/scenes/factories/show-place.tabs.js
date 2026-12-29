export const parts = { tabs: 'm-tabs', lists: 'm-list[data-for]*' };

// A tab chosen shows its own list.
export function showPlace({ tabs, lists }) {
  tabs.on('change', ({ value }) => {
    for (const list of lists) list.element.hidden = list.element.dataset.for !== value;
  });
}
