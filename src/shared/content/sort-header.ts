import type { SortHeaderConfig } from 'material-addons/components/sort-header';
import { choose, section, string, text, type ComponentDefinition, type ComponentState } from './types';

const source = 'https://github.com/floor/material-addons/tree/main/src/components/sort-header#sort-header';
export const sortHeaderRows = (state: ComponentState) => state.dataset === 'deliveries'
  ? [{ item: 'Lisbon', value: 3 }, { item: 'Porto', value: 1 }, { item: 'Coimbra', value: 2 }]
  : [{ item: 'Desk lamp', value: 12 }, { item: 'Office chair', value: 4 }, { item: 'Notebook', value: 28 }];
export const sortHeaderCaption = (state: ComponentState) => state.dataset === 'deliveries' ? 'Delivery estimates in days' : 'Available inventory';
export const sortHeaderComponent: ComponentDefinition<SortHeaderConfig> = {
  group: 'Add-ons', name: 'Sort header', factory: 'createSortHeader', variable: 'sortHeader',
  description: 'Request ascending or descending order from a table column. The application sorts the rows and commits the direction.',
  summary: 'A sortable column heading with native table semantics.', styles: [], previewLayout: 'fill',
  controls: section('Content', [text('label', 'Column label', 'Stock'), choose('direction', 'Sort direction', ['none', 'ascending', 'descending'], 'none'), choose('dataset', 'Table data', ['inventory', 'deliveries'], 'inventory')]),
  scenarios: [
    { id: 'inventory', name: 'Inventory', description: 'Order shop stock by the quantity available.', options: {}, source },
    { id: 'delivery-estimates', name: 'Delivery estimates', description: 'Compare delivery times for three destinations.', options: { dataset: 'deliveries', label: 'Days', direction: 'ascending' }, source },
  ],
  config: state => ({ label: string(state, 'label').trim() || 'Stock', direction: state.direction === 'ascending' || state.direction === 'descending' ? state.direction : null, onSort: () => {} }),
};

export const sortHeaderCode = (state: ComponentState): string => {
  const { label, direction } = sortHeaderComponent.config(state);
  return `import { createTable } from 'material-addons/components/table';
import { createSortHeader } from 'material-addons/components/sort-header';
import 'material/styles/base';
import 'material/styles/button';
import 'material-addons/styles';

const rows = ${JSON.stringify(sortHeaderRows(state), null, 2)};
const table = createTable({
  caption: ${JSON.stringify(sortHeaderCaption(state))},
  columns: [{ label: 'Item', cell: row => row.item }, { label: ${JSON.stringify(label)}, cell: row => row.value }],
  rows,
});
const header = createSortHeader({
  label: ${JSON.stringify(label)},
  direction: ${JSON.stringify(direction)},
  onSort: sort,
});
function sort(direction) {
  const ordered = [...rows].sort((a, b) => direction === 'ascending' ? a.value - b.value : b.value - a.value);
  const body = table.tBodies[0];
  body.replaceChildren();
  for (const item of ordered) {
    const row = body.insertRow();
    row.insertCell().textContent = item.item;
    row.insertCell().textContent = String(item.value);
  }
  header.setDirection(direction);
}
table.tHead.rows[0].cells[1].replaceWith(header.element);
${direction ? `sort(${JSON.stringify(direction)});\n` : ''}document.body.append(table);
`;
};
