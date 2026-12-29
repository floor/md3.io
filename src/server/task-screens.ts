// The list page's task list, in a card: material's list, each row with a checkbox of its own at its end, named after its task. A
// press on the row checks it too: in a list of several choices the two are one (material 3.23.11). How many are done is
// counted under the title (src/client/catalog/list.ts).
import { m } from '../shared/markup';
import { listRows, type ListRow } from './list-rows';

export function taskList(title: string, tasks: readonly ListRow[]) {
  const { list, ...codes } = listRows({ ariaLabel: title, variant: 'segmented', selection: 'multiple', rows: tasks });
  return { ...codes, markup: `<div class="property-card property-card--form" data-tasks>${m('card', { variant: 'elevated', headline: title }, `<span slot="subhead" role="status" data-tasks-done>${tasks.filter(task => task.checkbox).length} of ${tasks.length} done</span>${list}`)}</div>` };
}
