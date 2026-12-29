export const parts = { destinations: 'm-navigation-bar, m-navigation-rail, m-navigation-drawer', pages: '[data-for]@element*' };

// A destination chosen shows its own page.
export function showPlace({ destinations, pages }) {
  destinations.on('select', ({ id }) => {
    for (const page of pages) page.hidden = page.dataset.for !== id;
  });
}
