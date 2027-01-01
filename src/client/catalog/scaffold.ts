// A figure's scene held by material's scaffold: <m-scaffold>. On the scaffold's own page, its screens hold bars, rails
// and panes: each element's module is loaded when its screen has one. What an app does is its example's own script
// (data/scenes): a message or a person chosen opens beside the list when both panes fit, in its place when one does
// (scaffold.show), and Back returns (scaffold.dismiss), as material's scaffold guide shows.
import 'material/elements/css/scaffold';
import { defineScaffold } from 'material/components/scaffold/element';
import { followWay } from '../../../data/scenes/follow-way.js';
import { openMessage } from '../../../data/scenes/open-message.js';
import { playAlbums } from '../../../data/scenes/play-albums.js';
import { talk } from '../../../data/scenes/talk.js';
import { appear } from './motion';

const menu = async () => {
  await import('material/elements/css/menu');
  const { defineMenu } = await import('material/elements');
  return { define: defineMenu };
};
const scenes: readonly [tag: string, load: () => Promise<{ define: () => unknown }>][] = [
  ['m-list', () => import('./list')],
  ['m-app-bar', () => import('./app-bar')],
  ['m-navigation-bar', () => import('./navigation-bar')],
  ['m-navigation-rail', () => import('./navigation-rail')],
  ['m-card', () => import('./card')],
  ['m-fab', () => import('./fab')],
  ['m-extended-fab', () => import('./extended-fab')],
  ['m-button', () => import('./button')],
  ['m-icon-button', () => import('./icon-button')],
  ['m-text-field', () => import('./text-field')],
  ['m-chips', () => import('./chips')],
  ['m-toolbar', () => import('./toolbar')],
  ['m-switch', () => import('./switch')],
  ['m-menu', menu],
];
/** The modules of what a screen holds, their elements defined: a screen that changes asks again (playground/builder). */
export const defineParts = (screen: ParentNode) => Promise.all(scenes.filter(([tag]) => screen.querySelector(tag)).map(([, load]) => load().then(scene => scene.define())));

type Scaffold = HTMLElement & { visible?: readonly string[] };
/** The apps, by what their screens have: their script, and what fades in when another is chosen beside the list. */
const APPS: readonly [mark: string, start: (app: HTMLElement, signal: AbortSignal) => void, fades?: string][] = [
  ['[data-mail-subject]', openMessage, '.scaffold-mail > *'],
  ['[data-talk-log]', talk, '[data-talk-log]'],
  ['[data-player-song]', playAlbums],
  ['[data-way-play]', followWay],
];

export const define = (visual?: Element): void | (() => void) => {
  defineScaffold();
  if (!visual) return;
  const stop = new AbortController(), { signal } = stop;
  const loaded = defineParts(visual);
  // Once its components are there: their properties are theirs to take.
  void loaded.then(() => {
    if (signal.aborted) return;
    for (const scaffold of visual.querySelectorAll<Scaffold>('.property-app-window > m-scaffold, m-scaffold[layout="list-detail"]')) for (const [mark, start, fades] of APPS) {
      if (!scaffold.querySelector(mark)) continue;
      start(scaffold.parentElement!, signal);
      if (!fades) continue;
      // In one pane the scaffold slides it in; beside the list, it takes the place of the last.
      scaffold.querySelector('m-list')?.addEventListener('change', event => {
        if ((event as CustomEvent<{ value?: string }>).detail?.value && (scaffold.visible?.length ?? 1) > 1) appear(...scaffold.querySelectorAll(fades));
      }, { signal });
    }
  });
  return () => stop.abort();
};
