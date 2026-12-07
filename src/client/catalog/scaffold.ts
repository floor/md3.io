// A figure's scene held by material's scaffold: <m-scaffold>. On the scaffold's own page, its screens hold bars, rails
// and panes: each element's module is loaded when its screen has one. In a list-detail screen, a message chosen opens:
// beside the list when both panes fit, in the list's place when one does (scaffold.show), and Back returns
// (scaffold.dismiss), as material's scaffold guide shows.
import 'material/elements/css/scaffold';
import { defineScaffold } from 'material/components/scaffold/element';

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

type Scaffold = HTMLElement & { show?: (pane: string) => boolean; dismiss?: () => boolean };

/** A list-detail screen: the message chosen in the list is the one the detail pane shows. */
function messages(scaffold: Scaffold): () => void {
  // The list draws its own rows: its `change` event, with `{ value }`, names the message chosen.
  const open = (event: Event) => {
    const value = (event as CustomEvent<{ value?: string }>).detail?.value;
    if (value === undefined || value === null) return;
    for (const message of scaffold.querySelectorAll<HTMLElement>('[data-message]')) message.hidden = message.dataset.message !== value;
    scaffold.show?.('detail');
  };
  const back = (event: Event) => { if ((event.target as Element).closest('[data-scaffold-back]')) scaffold.dismiss?.(); };
  const list = scaffold.querySelector('[slot="list"]'), detail = scaffold.querySelector('[slot="detail"]');
  list?.addEventListener('change', open);
  detail?.addEventListener('click', back);
  return () => { list?.removeEventListener('change', open); detail?.removeEventListener('click', back); };
}

export const define = (visual?: Element): void | (() => void) => {
  defineScaffold();
  if (!visual) return;
  for (const [tag, load] of scenes) if (visual.querySelector(tag)) void load().then(scene => scene.define());
  const cleanups = [...visual.querySelectorAll<Scaffold>('m-scaffold[layout="list-detail"]')].map(messages);
  return () => { for (const cleanup of cleanups) cleanup(); };
};
