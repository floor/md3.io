import { createSortHeader, type SortHeaderConfig, type SortDirection } from 'material-addons/components/sort-header';
import { createTable } from 'material-addons/components/table';

export function createSortHeaderDemo(config: SortHeaderConfig, rows: { item: string; value: number }[], caption: string) {
  const table = createTable({ caption, columns: [{ label: 'Item', cell: row => row.item }, { label: config.label, cell: row => row.value }], rows });
  const header = createSortHeader({ ...config, onSort: sort });
  function sort(direction: SortDirection) {
    const ordered = [...rows].sort((a, b) => direction === 'ascending' ? a.value - b.value : b.value - a.value);
    const body = table.tBodies[0]!;
    body.replaceChildren();
    for (const item of ordered) {
      const row = body.insertRow();
      row.insertCell().textContent = item.item;
      row.insertCell().textContent = String(item.value);
    }
    header.setDirection(direction);
  }
  table.tHead!.rows[0]!.cells[1]!.replaceWith(header.element);
  if (config.direction) sort(config.direction);
  return { element: table, destroy() { header.destroy(); table.remove(); } };
}
