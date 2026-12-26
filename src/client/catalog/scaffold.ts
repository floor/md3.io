// A figure's scene held by material's scaffold: <m-scaffold>. On the scaffold's own page, its screens hold bars, rails
// and panes: each element's module is loaded when its screen has one. In a list-detail screen, a message chosen opens:
// beside the list when both panes fit, in the list's place when one does (scaffold.show), and Back returns
// (scaffold.dismiss), as material's scaffold guide shows.
import 'material/elements/css/scaffold';
import { defineScaffold } from 'material/components/scaffold/element';
import { appear } from './motion';

const scenes = [
  ['m-list', () => import('./list')],
  ['m-app-bar', () => import('./app-bar')],
  ['m-navigation-bar', () => import('./navigation-bar')],
  ['m-navigation-rail', () => import('./navigation-rail')],
  ['m-card', () => import('./card')],
  ['m-fab', () => import('./fab')],
  ['m-extended-fab', () => import('./extended-fab')],
  ['m-button', () => import('./button')],
  ['m-icon-button', () => import('./icon-button')],
] as const;

type Scaffold = HTMLElement & { show?: (pane: string) => boolean; dismiss?: () => boolean; visible?: readonly string[] };

type Mail = { from: string; subject: string; time: string; body: string[] };
/** A list-detail screen: the message chosen in the list is the one the detail pane shows, its text put in the one drawn. */
function messages(scaffold: Scaffold): () => void {
  const rows = scaffold.querySelector<HTMLElement & { value?: string | null }>('[slot="list"] m-list');
  const beside = () => (scaffold.visible?.length ?? 1) > 1;
  // The message the detail pane holds. The list marks it while both panes show; alone, it marks none, so any message,
  // the last read too, opens again.
  let shown = rows?.value ?? '0';
  const mark = () => { if (rows) rows.value = beside() ? shown : null; };
  // The list draws its own rows: its `change` event, with `{ value }`, names the message chosen.
  const open = (event: Event) => {
    const value = (event as CustomEvent<{ value?: string }>).detail?.value;
    // Pressed again beside its message, a row stays chosen.
    if (value === undefined || value === null) return mark();
    shown = value;
    const article = scaffold.querySelector<HTMLElement>('[data-mail]');
    const message = article && (JSON.parse(article.dataset.mail!) as Mail[])[Number(value)];
    if (article && message) {
      const field = (name: string) => article.querySelector<HTMLElement>(`[data-mail-${name}]`)!;
      field('subject').textContent = message.subject;
      field('initial').textContent = message.from.charAt(0);
      field('from').textContent = message.from;
      field('time').textContent = `to me · ${message.time}`;
      // In one pane the scaffold slides it in; beside the list, it takes the place of the last.
      if (beside()) appear(...article.children);
      field('body').replaceChildren(...message.body.map(line => Object.assign(document.createElement('p'), { textContent: line })));
    }
    scaffold.show?.('detail');
    mark();
  };
  const back = (event: Event) => { if ((event.target as Element).closest('[data-scaffold-back]')) scaffold.dismiss?.(); };
  const list = scaffold.querySelector('[slot="list"]'), detail = scaffold.querySelector('[slot="detail"]');
  // Back is there only while one pane shows: beside the list, the message has nowhere to go back to. The scaffold
  // tells when it crosses a breakpoint (sizechange), as its window or its container changes size.
  const panes = () => { for (const button of scaffold.querySelectorAll<HTMLElement>('[data-scaffold-back]')) button.hidden = beside(); mark(); };
  list?.addEventListener('change', open);
  detail?.addEventListener('click', back);
  scaffold.addEventListener('sizechange', panes);
  void customElements.whenDefined(scaffold.localName).then(panes);
  return () => { list?.removeEventListener('change', open); detail?.removeEventListener('click', back); scaffold.removeEventListener('sizechange', panes); };
}

export const define = (visual?: Element): void | (() => void) => {
  defineScaffold();
  if (!visual) return;
  for (const [tag, load] of scenes) if (visual.querySelector(tag)) void load().then(scene => scene.define());
  const cleanups = [...visual.querySelectorAll<Scaffold>('m-scaffold[layout="list-detail"]')].map(messages);
  return () => { for (const cleanup of cleanups) cleanup(); };
};
