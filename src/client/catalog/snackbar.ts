// The snackbar card: the real snackbar, shown in the card's phone over a photo grid. Retry
// works; a fresh one comes back a moment after it closes.
import 'material/elements/css/snackbar';
import 'material/elements/css/button';
import { registerStyles } from 'material/elements';
import createSnackbar, { type SnackbarConfig } from 'material/components/snackbar';
import { keepFocusInCard } from './card-focus';
import { figure, surface } from './surface';
import { SETTLE_STYLES, surfaceKit } from '../playground/surface';
import { SURFACE_EVENTS } from '../playground/constants';

const config: SnackbarConfig = { message: 'Couldn’t send photo. Retrying in 5 seconds.', action: 'Retry', position: 'center', duration: 'indefinite' };

// Shown, material puts the snackbar on <body>, fixed to the window. Here it is set back in
// the card, at the foot of the phone's screen.
registerStyles({
  'catalog-snackbar': '.catalog-snackbar{display:flex;align-items:flex-end;justify-content:center;width:100%;padding:0 12px}'
    + '.catalog-snackbar .mtrl-snackbar{position:relative!important;inset:auto!important;transform:none!important;translate:none!important;margin:0!important;width:100%;max-width:min(100%,600px);min-width:0}',
});

// A property section's snackbar (playground) is live in place: its action or its close button
// closes it, with material's transition, and the block's button shows it again. Material would move a shown
// snackbar to the page's body and off it once closed: here its own visible class, inert and aria-hidden are set
// in place, and a press on its buttons is caught before material's handlers take it away.
const inPlace = (snackbarConfig: SnackbarConfig) => {
  const host = document.createElement('div');
  host.className = 'catalog-snackbar';
  const snackbar = createSnackbar({ position: 'center', duration: 'indefinite', ...snackbarConfig });
  const element = snackbar.element;
  const kit = surfaceKit(host);
  let shown = false;
  const show = (open: boolean) => {
    if (open === shown) return;
    shown = open;
    element.classList.toggle('mtrl-snackbar--visible', open);
    element.inert = !open;
    element.toggleAttribute('aria-hidden', !open);
    kit.announce(open);
  };
  const onPress = (event: Event) => {
    const button = (event.target as Element).closest?.('button');
    if (!button || !element.contains(button)) return;
    event.stopPropagation();
    show(false);
    if (button.matches('.mtrl-snackbar__action, .mtrl-snackbar__action *')) host.dispatchEvent(new CustomEvent('catalog-snackbar-action', { bubbles: true, composed: true }));
  };
  host.append(element);
  host.addEventListener('click', onPress, true);
  kit.onOpenRequest(() => show(true));
  kit.settle(() => show(true));
  return { element: host, destroy: () => { host.removeEventListener('click', onPress, true); snackbar.destroy(); } };
};

// A photo (message-screens.ts): saved again, the snackbar shows; View opens its album, whose back button returns.
const savedPhoto = (scene: HTMLElement, showAgain: () => void): (() => void) => {
  const album = scene.querySelector<HTMLElement>('[data-album]')!, page = scene.querySelector<HTMLElement>('.property-photo-page')!, stop = new AbortController();
  const open = (shown: boolean) => {
    album.hidden = !shown;
    page.inert = shown;
    scene.querySelector<HTMLElement>(shown ? '[data-album] m-icon-button' : '[data-save-photo]')?.focus({ preventScroll: true });
  };
  scene.addEventListener('catalog-snackbar-action', () => open(true), { signal: stop.signal });
  scene.querySelector('[data-save-photo]')?.addEventListener('click', showAgain, { signal: stop.signal });
  album.querySelector('m-icon-button')?.addEventListener('click', () => open(false), { signal: stop.signal });
  return () => stop.abort();
};

export const define = (visual?: Element): void | (() => void) => {
  figure('md3-catalog-snackbar-figure', ['progress', 'button', 'icon-button', 'snackbar', 'catalog-snackbar', SETTLE_STYLES], options => inPlace(options as never));
  defineCard();
  // A mail app (component-properties.ts): a message chosen is archived and the snackbar shows; Undo brings back the
  // last one. The page loads with one just archived.
  const scene = visual?.querySelector<HTMLElement>('.property-app--snack'), list = scene?.querySelector('m-list');
  if (!scene) return;
  void import('./app-bar').then(bar => bar.define());
  void import('./scaffold').then(screen => screen.define());
  void import('./icon-button').then(button => button.define(visual));
  const showAgain = () => scene.querySelector('md3-catalog-snackbar-figure')?.dispatchEvent(new CustomEvent(SURFACE_EVENTS.OPEN));
  if (!list) return savedPhoto(scene, showAgain);
  void import('./list').then(listScene => listScene.define());
  const loaded = scene.querySelector<HTMLTemplateElement>('template[data-archived]')?.content.firstElementChild?.cloneNode(true) as Element | undefined;
  let archived: { item: Element; before: Element | null } | undefined = loaded && { item: loaded, before: list.children[1] ?? null };
  const onActivate = (event: Event) => {
    const value = (event as CustomEvent<{ value: string }>).detail?.value;
    const item = [...list.children].find(child => child.getAttribute('value') === value);
    if (!item) return;
    // A row acts here; it is not a choice that stays.
    event.preventDefault();
    archived = { item, before: item.nextElementSibling };
    item.remove();
    showAgain();
  };
  const onUndo = () => {
    if (!archived) return;
    list.insertBefore(archived.item, archived.before?.parentElement === list ? archived.before : null);
    archived = undefined;
  };
  list.addEventListener('activate', onActivate);
  scene.addEventListener('catalog-snackbar-action', onUndo);
  return () => { list.removeEventListener('activate', onActivate); scene.removeEventListener('catalog-snackbar-action', onUndo); };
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
