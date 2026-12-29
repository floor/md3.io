// The snackbar card: the real snackbar, shown in the card's phone over a photo grid. Retry
// works; a fresh one comes back a moment after it closes.
import 'material/elements/css/snackbar';
import 'material/elements/css/button';
import { registerStyles } from 'material/elements';
import createSnackbar, { type SnackbarConfig } from 'material/components/snackbar';
import { keepFocusInCard } from './card-focus';
import { figure, surface } from './surface';
import { SETTLE_STYLES, surfaceKit } from '../playground/surface';
import { ACTION, runSnackbarApp, SAY, type Say } from './snackbar-app';

const config: SnackbarConfig = { message: 'Couldn’t send photo. Retrying in 5 seconds.', action: 'Retry', position: 'center', duration: 'indefinite' };

// Shown, material puts the snackbar on <body>, fixed to the window. Here it is set back in
// the card, at the foot of the phone's screen.
registerStyles({
  'catalog-snackbar': '.catalog-snackbar{box-sizing:border-box;display:flex;align-items:flex-end;justify-content:center;width:100%;padding:0 12px}'
    + '.catalog-snackbar--start{justify-content:flex-start}'
    + '.catalog-snackbar .mtrl-snackbar{position:relative!important;inset:auto!important;transform:none!important;translate:none!important;margin:0!important;width:100%;max-width:min(100%,600px);min-width:0}'
    // At an edge it is as wide as its text, from 344px.
    + '.catalog-snackbar--start .mtrl-snackbar{width:auto;min-width:min(100%,344px)}',
});

// A property section's snackbar (playground) is live in place: its action or its close button
// closes it, with material's transition, and the block's button shows it again. Material would move a shown
// snackbar to the page's body and off it once closed: here its own visible class, inert and aria-hidden are set
// in place, and a press on its buttons is caught before material's handlers take it away.
// The app around it (snackbar-app.ts) gives it what to say: a new snackbar each time, one on screen at a time. Without an
// action it goes after 4 seconds, material's own `short`.
const GONE = 200, SHORT = 4000;
const inPlace = (snackbarConfig: SnackbarConfig, scene: Record<string, unknown>) => {
  const host = document.createElement('div');
  host.className = `catalog-snackbar catalog-snackbar--${snackbarConfig.position ?? 'center'}`;
  const build = (next: SnackbarConfig) => createSnackbar({ position: 'center', duration: 'indefinite', ...next });
  let snackbar = build(snackbarConfig), shown = false, onAction: (() => void) | undefined, timer = 0;
  const waiting: Say[] = [], kit = surfaceKit(host);
  const show = (open: boolean) => {
    if (open === shown) return;
    shown = open;
    const { element } = snackbar;
    element.classList.toggle('mtrl-snackbar--visible', open);
    element.inert = !open;
    element.toggleAttribute('aria-hidden', !open);
    kit.announce(open);
  };
  const hidden = () => { snackbar.element.inert = true; snackbar.element.toggleAttribute('aria-hidden', true); };
  const next = () => {
    const what = waiting.shift();
    if (!what) return;
    snackbar.destroy();
    snackbar = build({ ...snackbarConfig, message: what.message, action: what.action });
    onAction = what.onAction;
    host.replaceChildren(snackbar.element);
    hidden();
    // Drawn closed first, so that it comes in.
    snackbar.element.getBoundingClientRect();
    show(true);
    if (!what.action) timer = window.setTimeout(close, SHORT);
  };
  const close = () => {
    clearTimeout(timer);
    if (!shown) return next();
    show(false);
    timer = window.setTimeout(next, GONE);
  };
  const say = (event: Event) => {
    const what = (event as CustomEvent<Say>).detail;
    // One that waits its turn comes after the one shown; news about what was just done takes its place.
    if (!what.queued) waiting.length = 0;
    waiting.push(what);
    if (!what.queued || (!shown && waiting.length === 1)) close();
  };
  const onPress = (event: Event) => {
    const button = (event.target as Element).closest?.('button');
    if (!button || !snackbar.element.contains(button)) return;
    event.stopPropagation();
    const act = button.matches('.mtrl-snackbar__action, .mtrl-snackbar__action *') ? onAction : undefined, acted = button.matches('.mtrl-snackbar__action, .mtrl-snackbar__action *');
    onAction = undefined;
    close();
    if (act) act(); else if (acted) host.dispatchEvent(new CustomEvent(ACTION, { bubbles: true, composed: true }));
  };
  host.append(snackbar.element);
  host.addEventListener('click', onPress, true);
  kit.onOpenRequest(() => show(true));
  let outer: Node | undefined;
  queueMicrotask(() => { const root = host.getRootNode(); outer = root instanceof ShadowRoot ? root.host : host; outer.addEventListener(SAY, say); });
  if (scene.shut) hidden(); else kit.settle(() => show(true));
  return { element: host, destroy: () => { clearTimeout(timer); host.removeEventListener('click', onPress, true); outer?.removeEventListener(SAY, say); snackbar.destroy(); } };
};

export const define = (visual?: Element): void | (() => void) => {
  figure('md3-catalog-snackbar-figure', ['progress', 'button', 'icon-button', 'snackbar', 'catalog-snackbar', SETTLE_STYLES], (options, scene) => inPlace(options as never, scene));
  defineCard();
  const scene = visual?.querySelector<HTMLElement>('[data-snack-app]');
  if (!scene) return;
  void import('./scaffold').then(screen => screen.define(scene));
  void import('./icon-button').then(button => button.define(visual));
  if (scene.querySelector('m-toolbar')) void import('./toolbar').then(toolbar => toolbar.define());
  if (scene.querySelector('m-text-field')) void import('./text-field').then(field => field.define());
  return runSnackbarApp(scene);
};
const defineCard = (): void => surface('md3-catalog-snackbar', ['progress', 'button', 'icon-button', 'snackbar', 'catalog-snackbar'], () => {
  const host = document.createElement('div');
  host.className = 'catalog-snackbar';
  let snackbar = createSnackbar(config);
  let timer = 0;
  let active = true;
  const showHere = () => {
    if (!active) return;
    snackbar.show();
    host.append(snackbar.element);
  };
  const again = () => {
    if (!active) return;
    snackbar.destroy();
    snackbar = createSnackbar(config);
    snackbar.on('close', () => { timer = window.setTimeout(again, 1500); });
    showHere();
  };
  snackbar.on('close', () => { timer = window.setTimeout(again, 1500); });
  keepFocusInCard(host);
  // Once the card is in the page: the snackbar measures itself as it shows.
  const frame = requestAnimationFrame(showHere);
  return { element: host, destroy: () => { active = false; cancelAnimationFrame(frame); clearTimeout(timer); snackbar.destroy(); } };
});
