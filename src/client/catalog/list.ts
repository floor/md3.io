// The list card: <m-list>. The Overview's task list (src/server/task-screens.ts) has a checkbox in each row; the tasks
// done are counted here, under its title.
import 'material/elements/css/list';
import 'material/elements/css/checkbox';
import { defineCheckbox, defineList } from 'material/elements';
import { runChatApp } from './chat-app';

export const define = (visual?: Element): void | (() => void) => {
  defineCheckbox();
  defineList();
  if (visual?.matches('.catalog-visual--list') && visual.querySelector('[data-chat-app]')) return runChatApp(visual);
  const tasks = visual?.querySelector('.property-tasks'), list = tasks?.querySelector('m-list'), done = tasks?.querySelector('[data-tasks-done]');
  if (!list || !done) return;
  const count = () => {
    // The list keeps a row's own trailing content in its root.
    const checks = [...(list.shadowRoot ?? list).querySelectorAll<HTMLElement & { checked: boolean }>('m-checkbox')];
    done.textContent = `${checks.filter(check => check.checked).length} of ${checks.length} done`;
  };
  list.addEventListener('change', count);
  return () => list.removeEventListener('change', count);
};
