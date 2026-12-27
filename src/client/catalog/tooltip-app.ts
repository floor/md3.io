// The tooltip page's apps (src/server/tooltip-screens.ts): each icon button gets its <m-tooltip>, which shows on hover, focus
// and touch as material has it; the page opens with one shown (tooltip-over.ts), until another is asked for.
import { $, pressed } from './app-rows';
import { glide } from './motion';
import { TIP_ACTION, TIP_HIDE, TIP_SHOW } from './tooltip-over';

type Undo = void | (() => void);

/** Newest first, or under the places they were taken. */
const photos = (scene: HTMLElement, signal: AbortSignal, hide: () => void) => {
  const library = $(scene, '[data-library]'), button = $(scene, '[data-tip-target]'), newest = [...library.querySelectorAll('img')].map(image => image.closest('picture') ?? image), headings = [...library.querySelectorAll<HTMLElement>('[data-heading]')];
  const placeOf = (picture: Element) => (picture.matches('img') ? picture : $(picture, 'img')).getAttribute('data-place');
  let grouped = false;
  const group = () => {
    grouped = !grouped;
    glide(newest as HTMLElement[], () => {
      for (const heading of headings) heading.hidden = !grouped;
      library.append(...(grouped ? headings.flatMap(heading => [heading, ...newest.filter(picture => placeOf(picture) === heading.dataset.heading)]) : newest));
    });
    button.textContent = grouped ? 'Newest first' : 'Group by place';
    hide();
  };
  button.addEventListener('click', group, { signal });
  scene.addEventListener(TIP_ACTION, event => {
    if ((event as CustomEvent<string>).detail === 'Try it') group(); else hide();
    button.focus({ preventScroll: true });
  }, { signal });
};

const mail = (scene: HTMLElement, signal: AbortSignal) => {
  const messages = [...scene.querySelectorAll<HTMLElement>('[data-message]')];
  scene.addEventListener('click', event => {
    if (!pressed(event, '[data-next]')) return;
    const at = messages.findIndex(message => !message.hidden);
    messages.forEach((message, index) => { message.hidden = index !== (at + 1) % messages.length; });
  }, { signal });
};

/** Runs the app of a figure; returns its undo. */
export const runTooltipApp = (scene: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop, figure = $(scene, 'md3-catalog-tooltip-figure'), app = scene.dataset.tipApp;
  const hide = () => figure.dispatchEvent(new CustomEvent(TIP_HIDE)), undo: Undo[] = [];
  const later = (loading: Promise<Undo>) => void loading.then(made => { if (signal.aborted) made?.(); else undo.push(made); });
  void import('./scaffold').then(screen => screen.define(scene));
  void import('./icon-button').then(button => button.define(scene));
  if (scene.querySelector('m-app-bar')) void import('./app-bar').then(bar => bar.define());
  if (scene.querySelector('m-list')) void import('./list').then(list => list.define());
  if (scene.querySelector('m-button')) void import('./button').then(button => button.define(scene));
  if (scene.querySelector('m-text-field')) void import('./text-field').then(field => field.define());
  if (app === 'photos') photos(scene, signal, hide);
  if (app === 'mail') mail(scene, signal);
  // The toolbar formats the note (toolbar.ts), and the player plays (player.ts).
  if (app === 'note') later(import('./toolbar').then(toolbar => toolbar.define(scene)));
  if (app === 'player') later(Promise.all([import('./slider'), import('./player')]).then(([slider, { player }]) => { slider.define(); return player($(scene, '[data-now]')); }));

  // One for each button without text: it says the button's name, also once it changes (Play, Pause).
  const buttons = [...scene.querySelectorAll<HTMLElement>('m-icon-button')], tips = new Map(buttons.map(button => {
    const tip = document.createElement('m-tooltip') as HTMLElement & { target: HTMLElement };
    tip.setAttribute('position', scene.dataset.tips!);
    tip.setAttribute('text', button.getAttribute('aria-label')!);
    scene.append(tip);
    tip.target = button;
    return [button, tip] as const;
  }));
  const names = new MutationObserver(changes => { for (const { target } of changes) tips.get(target as HTMLElement)?.setAttribute('text', (target as HTMLElement).getAttribute('aria-label')!); });
  for (const button of buttons) names.observe(button, { attributeFilter: ['aria-label'] });
  signal.addEventListener('abort', () => { names.disconnect(); for (const tip of tips.values()) tip.remove(); for (const made of undo) made?.(); });

  const target = $(scene, '[data-tip-target]');
  const other = (event: Event) => { const button = pressed(event, 'm-icon-button'); if (button && button !== target) hide(); };
  for (const type of ['pointerover', 'focusin']) scene.addEventListener(type, other, { signal });
  // A tooltip keeps to the window, which here is the page: at the screen's side, it lines up with its button's edge, to stay
  // in the device. Set as the pointer or the focus comes into the app: what it shows may have changed.
  const keepIn = () => {
    const screen = scene.getBoundingClientRect(), near = 40 * screen.width / scene.offsetWidth, rtl = getComputedStyle(scene).direction === 'rtl';
    for (const [button, tip] of tips) {
      const at = button.getBoundingClientRect(), side = scene.dataset.tips!;
      if (!at.width) continue;
      const left = at.left - screen.left < near, right = screen.right - at.right < near;
      tip.setAttribute('position', left === right ? side : `${side}-${left === rtl ? 'end' : 'start'}`);
    }
  };
  for (const type of ['pointerenter', 'focusin']) scene.addEventListener(type, keepIn, { signal });
  const start = () => { if (!signal.aborted && (!target.offsetWidth || figure.dispatchEvent(new CustomEvent(TIP_SHOW, { cancelable: true, detail: target })))) requestAnimationFrame(start); };
  requestAnimationFrame(start);
  return () => stop.abort();
};
