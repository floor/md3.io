// The list page's lists whose rows have a control of their own at their end: a checkbox, a switch, or icon buttons, each
// named after its row. Their code is written here: from the same markup, and for the factories from the same rows.
import { m } from '../shared/markup';
import { symbolFile, symbols } from '../shared/icons';
import { authoredHtml } from './authored-html';
import { treeCodes } from './tree-code';

type Icon = keyof typeof symbols;
/** An icon button that stays pressed: what it does to the row, and its icon once done. */
export interface RowAction { does: string; icon: Icon; done: Icon; on?: boolean }
export interface ListRow {
  id: string;
  headline: string;
  supportingText?: string;
  icon?: Icon;
  image?: string;
  selected?: boolean;
  /** Its control: a checkbox or a switch, on or off, or its actions. */
  checkbox?: boolean;
  switch?: boolean;
  actions?: readonly RowAction[];
}
export interface ListSpec { ariaLabel: string; variant?: string; selection?: 'none' | 'single' | 'multiple'; rows: readonly ListRow[] }

const nameOf = (action: RowAction, row: ListRow) => `${action.does} ${row.headline}`;
const controlOf = (row: ListRow): string => {
  for (const kind of ['checkbox', 'switch'] as const) if (row[kind] !== undefined) return m(kind, { slot: 'trailing', 'aria-label': row.headline, ...(row[kind] ? { checked: true } : {}) });
  const buttons = (row.actions ?? []).map(action => ({ toggle: true, icon: symbols[action.icon], 'selected-icon': symbols[action.done], 'aria-label': nameOf(action, row), ...(action.on ? { selected: true } : {}) }));
  if (buttons.length === 1) return m('icon-button', { slot: 'trailing', ...buttons[0] });
  return buttons.length ? `<span slot="trailing">${buttons.map(button => m('icon-button', button)).join('')}</span>` : '';
};
const markupOf = ({ ariaLabel, variant, selection = 'none', rows }: ListSpec) => m('list', { ...(variant ? { variant } : {}), selection, 'aria-label': ariaLabel }, rows.map(row =>
  m('list-item', { value: row.id, headline: row.headline, ...(row.supportingText ? { 'supporting-text': row.supportingText } : {}), ...(row.icon ? { 'leading-icon': symbols[row.icon] } : {}), ...(row.image ? { 'leading-image': row.image } : {}), ...(row.selected ? { selected: true } : {}) }, controlOf(row))).join(''));

const quote = (text: string) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
/** The list from its factory, each control from its own. */
function vanillaOf({ ariaLabel, variant, selection = 'none', rows }: ListSpec): string {
  const icons = new Map<string, string>();
  const iconOf = (icon: Icon) => {
    const file = symbolFile(symbols[icon]) ?? icon, name = `${file.replace(/[-_]([a-z0-9])/g, (_, letter: string) => letter.toUpperCase())}Icon`;
    icons.set(name, file);
    return name;
  };
  const used = new Set(['createList']);
  const trailing = (row: ListRow) => {
    if (row.checkbox !== undefined) { used.add('createCheckbox'); return `checkbox(${row.checkbox})`; }
    if (row.switch !== undefined) { used.add('createSwitch'); return `onOff(${row.switch})`; }
    if (!row.actions) return '';
    used.add('createIconButton');
    return `actions(${row.actions.map(action => `{ icon: ${iconOf(action.icon)}, selectedIcon: ${iconOf(action.done)}, ariaLabel: ${quote(nameOf(action, row))}${action.on ? ', selected: true' : ''} }`).join(', ')})`;
  };
  const items = rows.map(row => {
    const lines = [`id: ${quote(row.id)}`, `headline: ${quote(row.headline)}`, ...(row.supportingText ? [`supportingText: ${quote(row.supportingText)}`] : []),
      ...(row.icon ? [`leading: { type: 'icon', content: ${iconOf(row.icon)} }`] : []), ...(row.image ? [`leading: { type: 'image', content: ${quote(row.image)} }`] : [])];
    const end = trailing(row);
    return `    {\n${[...lines, ...(end ? [`trailing: ${end}`] : [])].map(line => `      ${line},\n`).join('')}    },`;
  });
  const helpers = [
    ...(used.has('createCheckbox') ? ["// The list names each checkbox after its row.\nconst checkbox = checked => ({ type: 'control', content: createCheckbox({ checked }).element });"] : []),
    ...(used.has('createSwitch') ? ["// The list names each switch after its row.\nconst onOff = checked => ({ type: 'control', content: createSwitch({ checked }).element });"] : []),
    ...(used.has('createIconButton') ? ["const actions = (...buttons) => {\n  const content = document.createElement('span');\n  content.append(...buttons.map(button => createIconButton({ toggle: true, ...button }).element));\n  return { type: 'control', content };\n};"] : []),
  ];
  // Among several choices a checked row is a chosen one.
  const chosen = rows.filter(row => row.selected || (selection === 'multiple' && row.checkbox)).map(row => quote(row.id));
  return `import { ${[...used].sort().join(', ')} } from 'material';
${[...icons].map(([name, file]) => `import ${name} from './icons/${file}.svg?raw';\n`).join('')}
${helpers.length ? `${helpers.join('\n')}\n` : ''}const list = createList({
${variant ? `  variant: ${quote(variant)},\n` : ''}${selection === 'none' ? '  trackSelection: false,\n' : ''}${selection === 'multiple' ? '  multiSelect: true,\n' : ''}${chosen.length ? `  initialSelection: [${chosen.join(', ')}],\n` : ''}  ariaLabel: ${quote(ariaLabel)},
  items: [
${items.join('\n')}
  ],
});
document.body.append(list.element);
`;
}

export function listRows(spec: ListSpec) {
  const list = markupOf(spec), vanilla = vanillaOf(spec);
  return { list, vanilla, 
    // Once registered, a list has its rows' controls in its own root, where a page's script does not find them.
    html: authoredHtml(list, spec.rows.some(row => row.actions) ? "Run this before the elements are registered: a list takes its rows' buttons with their icons." : ''), frameworks: { ...treeCodes(list), vanilla } };
}
