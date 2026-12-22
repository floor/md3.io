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

type Scaffold = HTMLElement & { show?: (pane: string) => boolean; dismiss?: () => boolean; readonly size?: string; readonly visible?: string[] };

/** A live scaffold figure in Core: a button with data-scaffold-show selects its pane, data-scaffold-back returns home
 * (shown only while one pane fits), and the caption reads the frame's width, size class and visible panes as material
 * reports them. Nested scaffolds answer for their own panes. */
function figure(visual: Element): () => void {
  const scaffolds = [...visual.querySelectorAll<Scaffold>('m-scaffold')];
  const root = scaffolds.find(scaffold => scaffold.parentElement === visual);
  const output = visual.closest('figure')?.querySelector<HTMLOutputElement>('[data-scaffold-size]');
  // A Back button returns in its own scaffold, or with data-scaffold-back="outer" in the one around it.
  const backOf = (back: HTMLElement) => {
    const own = back.closest<Scaffold>('m-scaffold');
    return back.dataset.scaffoldBack === 'outer' ? own?.parentElement?.closest<Scaffold>('m-scaffold') : own;
  };
  const click = (event: Event) => {
    const target = (event.target as Element).closest<HTMLElement>('[data-scaffold-show], [data-scaffold-back]');
    if (!target) return;
    if (target.dataset.scaffoldBack !== undefined) { backOf(target)?.dismiss?.(); return; }
    const scaffold = target.closest<Scaffold>('m-scaffold');
    for (const peer of target.parentElement?.querySelectorAll('[data-scaffold-show]') ?? []) peer.setAttribute('aria-current', String(peer === target));
    scaffold?.show?.(target.dataset.scaffoldShow!);
  };
  const read = () => {
    for (const back of visual.querySelectorAll<HTMLElement>('[data-scaffold-back]')) back.hidden = (backOf(back)?.visible?.length ?? 1) > 1;
    if (root?.size && output) output.value = `${Math.round(root.getBoundingClientRect().width)}px · ${root.size} · ${root.visible?.join(' + ')}`;
  };
  let frame = 0;
  const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(read); };
  visual.addEventListener('click', click);
  const observer = new ResizeObserver(later);
  for (const scaffold of scaffolds) { observer.observe(scaffold); scaffold.addEventListener('panechange', later); scaffold.addEventListener('sizechange', later); }
  void customElements.whenDefined('m-scaffold').then(later);
  return () => {
    cancelAnimationFrame(frame);
    visual.removeEventListener('click', click);
    observer.disconnect();
    for (const scaffold of scaffolds) { scaffold.removeEventListener('panechange', later); scaffold.removeEventListener('sizechange', later); }
  };
}

type Mail = { from: string; subject: string; time: string; body: string[] };
/** A list-detail screen: the message chosen in the list is the one the detail pane shows, its text put in the one drawn. */
function messages(scaffold: Scaffold): () => void {
  // The list draws its own rows: its `change` event, with `{ value }`, names the message chosen.
  const open = (event: Event) => {
    const value = (event as CustomEvent<{ value?: string }>).detail?.value;
    if (value === undefined || value === null) return;
    const article = scaffold.querySelector<HTMLElement>('[data-mail]');
    const message = article && (JSON.parse(article.dataset.mail!) as Mail[])[Number(value)];
    if (article && message) {
      const field = (name: string) => article.querySelector<HTMLElement>(`[data-mail-${name}]`)!;
      field('subject').textContent = message.subject;
      field('initial').textContent = message.from.charAt(0);
      field('from').textContent = message.from;
      field('time').textContent = `to me · ${message.time}`;
      field('body').replaceChildren(...message.body.map(line => Object.assign(document.createElement('p'), { textContent: line })));
    }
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
  if (visual.classList.contains('docs-scaffold__box')) cleanups.push(figure(visual));
  return () => { for (const cleanup of cleanups) cleanup(); };
};
