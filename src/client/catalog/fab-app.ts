// The apps under the FAB, the extended FAB and the FAB menu (src/server/fab-screens.ts): the button adds to the app's list or
// grid. An extended FAB is a FAB while the app scrolls down, as M3 has it, with material's own
// `collapse()` and `expand()`.
import { glide } from './motion';

const BUTTONS = ':scope > :is(m-fab, m-extended-fab, m-fab-menu)';

export const runFabApp = (visual?: Element): void | (() => void) => {
  const app = visual?.querySelector<HTMLElement>('[data-fab-app]'), items = app?.querySelector<HTMLElement>('[data-fab-items]'), button = app?.querySelector<HTMLElement>(BUTTONS);
  if (!app || !items || !button) return;
  void import('./scaffold').then(scene => scene.define());
  void import('./app-bar').then(scene => scene.define());
  void import('./icon-button').then(scene => scene.define(visual));
  const count = app.querySelector<HTMLElement>('[data-fab-count]');
  const stop = new AbortController(), { signal } = stop;
  const additions = [...app.querySelector<HTMLTemplateElement>('template[data-fab-additions]')?.content.children ?? []];
  const scaffold = app.querySelector<HTMLElement>(':scope > m-scaffold')!;
  const pane = () => scaffold.querySelector('[slot="main"]')?.assignedSlot?.closest('.mtrl-scaffold__pane');
  let made = 0;

  const add = (item: Element) => {
    if (item.localName === 'm-list-item') item.setAttribute('value', `new-${++made}`);
    const time = (row: Element) => (row.getAttribute('trailing-text') ?? '').padStart(5, '0');
    const after = items.hasAttribute('data-fab-sorted') ? [...items.children].find(row => time(row) > time(item)) ?? null : items.firstElementChild;
    glide([...items.children] as HTMLElement[], () => { items.insertBefore(item, after); });
    if (count) count.textContent = `${items.children.length} ${items.children.length === 1 ? count.dataset.one : count.dataset.many}`;
    if (!items.hasAttribute('data-fab-sorted')) pane()?.scrollTo({ top: 0 });
  };

  if (button.localName === 'm-fab-menu') button.addEventListener('select', event => {
    const item = additions.find(addition => addition.getAttribute('data-for') === (event as CustomEvent<{ value: string }>).detail?.value);
    if (item) add(item.cloneNode(true) as Element);
  }, { signal });
  else {
    let next = 0;
    button.addEventListener('click', () => { if (additions.length) add(additions[next++ % additions.length].cloneNode(true) as Element); }, { signal });
  }

  if (button.localName === 'm-extended-fab') void customElements.whenDefined('m-scaffold').then(() => {
    if (signal.aborted) return;
    const fab = button as HTMLElement & { collapse?: () => void; expand?: () => void };
    let last = 0;
    // The pane scrolls inside the scaffold's own root, which its scroll events do not leave.
    scaffold.shadowRoot?.addEventListener('scroll', event => {
      const top = (event.target as Element).scrollTop;
      if (top > 0 && Math.abs(top - last) < 10) return;
      if (top > last) fab.collapse?.(); else fab.expand?.();
      last = top;
    }, { capture: true, passive: true, signal });
  });
  return () => stop.abort();
};
