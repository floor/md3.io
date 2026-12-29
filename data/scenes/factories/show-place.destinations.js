export const parts = { destinations: 'm-navigation-bar, m-navigation-rail, m-navigation-drawer', lists: 'm-list[data-for]*' };

// A destination chosen shows its own list.
export function showPlace({ destinations, lists }) {
  destinations.on('select', ({ id }) => {
    for (const list of lists) list.element.hidden = list.element.dataset.for !== id;
  });
}
