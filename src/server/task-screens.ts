// The list page's task list, in a card: material's list, each row with a checkbox of its own at its end, named after its task. The
// rows are for reading: the list does not see an <m-checkbox> of its rows, to check it with a press on the row. How many
// are done is counted under the title (src/client/catalog/list.ts).
import { m } from '../shared/markup';
import { symbolFile, symbols } from '../shared/icons';
import { treeCodes } from './tree-code';

export type Task = { id: string; headline: string; supportingText: string; icon: keyof typeof symbols; done?: boolean };

export function taskList(title: string, tasks: readonly Task[]) {
  const list = m('list', { variant: 'segmented', selection: 'none', 'aria-label': title }, tasks.map(({ id, headline, supportingText, icon, done }) =>
    m('list-item', { value: id, headline, 'supporting-text': supportingText, 'leading-icon': symbols[icon] }, m('checkbox', { slot: 'trailing', 'aria-label': headline, ...(done ? { checked: true } : {}) }))).join(''));
  const name = (icon: Task['icon']) => `${(symbolFile(symbols[icon]) ?? icon).replace(/[-_]([a-z0-9])/g, (_, letter: string) => letter.toUpperCase())}Icon`;
  const vanilla = `import { createCheckbox, createList } from 'material';
${tasks.map(({ icon }) => `import ${name(icon)} from './icons/${symbolFile(symbols[icon])}.svg?raw';`).join('\n')}

// Each checkbox is named after its row, by the list.
const done = checked => ({ type: 'control', content: createCheckbox({ checked }).element });
const tasks = createList({
  variant: 'segmented',
  trackSelection: false,
  ariaLabel: '${title}',
  items: [
${tasks.map(({ id, headline, supportingText, icon, done }) => `    { id: '${id}', headline: '${headline}', supportingText: '${supportingText}', leading: { type: 'icon', content: ${name(icon)} }, trailing: done(${!!done}) },`).join('\n')}
  ],
});
document.body.append(tasks.element);
`;
  return { list, vanilla, frameworks: treeCodes(list),
    markup: `<div class="property-card property-card--form" data-tasks>${m('card', { variant: 'elevated', headline: title }, `<span slot="subhead" role="status" data-tasks-done>${tasks.filter(task => task.done).length} of ${tasks.length} done</span>${list}`)}</div>` };
}
