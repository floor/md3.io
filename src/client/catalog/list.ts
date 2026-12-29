// The list card: <m-list>. The Overview's task list (src/server/task-screens.ts) has a checkbox in each row; the tasks
// done are counted here, under its title. The header's settings are in settings-app.ts.
import 'material/elements/css/list';
import 'material/elements/css/checkbox';
import { defineCheckbox, defineList } from 'material/elements';
import { runSettingsApp } from './settings-app';

export const define = (visual?: Element): void | (() => void) => {
  defineCheckbox();
  defineList();
  if (visual?.querySelector('m-icon-button')) void import('./icon-button').then(scene => scene.define());
  if (visual?.querySelector('m-switch')) void import('./switch').then(scene => scene.define());
  if (visual?.matches('.catalog-visual--list') && visual.querySelector('[data-settings-app]')) return runSettingsApp(visual);
  const tasks = visual?.querySelector('[data-tasks]'), list = tasks?.querySelector('m-list'), done = tasks?.querySelector('[data-tasks-done]');
  if (!list || !done) return;
  void import('./card').then(scene => scene.define());
  const count = (event: Event) => {
    const { values } = (event as CustomEvent<{ values?: string[] }>).detail ?? {};
    if (values) done.textContent = `${values.length} of ${list.children.length} done`;
  };
  list.addEventListener('change', count);
  return () => list.removeEventListener('change', count);
};
