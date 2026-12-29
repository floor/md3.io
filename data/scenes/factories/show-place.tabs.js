export const parts = { tabs: 'm-tabs', pages: '[data-for]@element*' };

// A tab chosen shows its own page.
export function showPlace({ tabs, pages }) {
  tabs.on('change', ({ value }) => {
    for (const page of pages) page.hidden = page.dataset.for !== value;
  });
}
