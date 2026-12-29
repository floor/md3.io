export const parts = { button: 'm-fab', grid: 'div[data-fab-items]', count: '[data-fab-count]', additions: 'template[data-fab-additions]' };

// Each press adds a photo first in the grid, and the line above counts them.
export function addItems({ button, grid, count, additions }) {
  let added = 0;
  button.on('click', () => {
    grid.prepend(additions[added++ % additions.length].cloneNode());
    count.textContent = `${grid.children.length} photos`;
  });
}
