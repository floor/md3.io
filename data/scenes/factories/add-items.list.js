export const parts = { button: 'm-extended-fab, m-fab', list: 'm-list[data-fab-items]', count: '[data-fab-count]', additions: 'template[data-fab-additions]' };

// Each press adds a row, in its place by the hour, and the line above counts them.
export function addItems({ button, list, count, additions }) {
  const rows = list.getAllItems(), time = ({ trailing }) => trailing.content.padStart(5, '0');
  let added = 0;
  button.on('click', () => {
    const row = { ...additions[added % additions.length], id: `new-${++added}` }, at = rows.findIndex((other) => time(other) > time(row));
    rows.splice(at < 0 ? rows.length : at, 0, row);
    list.refresh();
    count.textContent = `${rows.length} ${count.dataset.many}`;
  });
}
