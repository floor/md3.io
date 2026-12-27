// The bottom-sheet card: <m-bottom-sheet>.
import 'material/elements/css/bottom-sheet';
import 'material/elements/css/list';
import 'material/elements/css/card';
import 'material/elements/css/divider';
import 'material/elements/css/progress';
import { defineBottomSheet, defineCard, defineDivider, defineList, defineProgress } from 'material/elements';
import { PLACES, placeSheet } from '../../shared/town-places';
import { define as defineButtonCard } from './button';
import { define as defineChipsCard } from './chips';
import { define as defineIconButtonCard } from './icon-button';
import { appear } from './motion';
import { localCatalogPhotoUrl } from './photo';

// Material gives the sheet 56px at each side in a window wider than 640px, as M3 does. It asks the browser's window; in a
// device stage the window is the device's, so a phone's sheet spans its screen (component-pages.css names the container).
const IN_STAGE = '@container stage-window (max-width: 640px){.mtrl-bottom-sheet__container{margin-inline:0}}';
let inStage: CSSStyleSheet | undefined;
const fitStage = (sheet: Element): void => {
  const root = sheet.shadowRoot;
  if (!root || !('adoptedStyleSheets' in root)) return;
  inStage ??= (() => { const style = new CSSStyleSheet(); style.replaceSync(IN_STAGE); return style; })();
  if (!root.adoptedStyleSheets.includes(inStage)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, inStage];
};

// A sheet's action closes it, as an app does, and leaves no row chosen for the next time. People ticked are counted on
// the button that sends to them.
const runActions = (visual: Element): (() => void) => {
  const close = (inside: Element) => inside.closest('m-bottom-sheet')?.removeAttribute('open');
  const onActivate = (event: Event) => {
    const list = event.target as HTMLElement & { value?: string | null };
    if (!list.matches('[data-sheet-actions]')) return;
    list.value = null;
    close(list);
  };
  const onClick = (event: Event) => { const button = (event.target as Element).closest('[data-sheet-close]'); if (button) close(button); };
  const onChange = (event: Event) => {
    const people = (event.target as Element).closest<HTMLElement & { value?: string[] }>('[data-sheet-people]');
    const send = people?.parentElement?.querySelector<HTMLElement>('[data-sheet-send]');
    if (!people || !send) return;
    const count = people.value?.length ?? 0;
    send.textContent = count ? `Send to ${count}` : 'Send';
    send.toggleAttribute('disabled', !count);
  };
  visual.addEventListener('activate', onActivate);
  visual.addEventListener('click', onClick);
  visual.addEventListener('change', onChange);
  return () => { visual.removeEventListener('activate', onActivate); visual.removeEventListener('click', onClick); visual.removeEventListener('change', onChange); };
};

// The map's restaurants: a marker brings its own into the sheet, opened if it was closed, and the map moves to show it in
// the middle; the chips leave the markers that fit them all.
const pickPlaces = (visual: Element): (() => void) | void => {
  const page = visual.querySelector<HTMLElement>('.property-map-page'), sheet = visual.querySelector<HTMLElement & { show?: () => void }>('.property-app--map m-bottom-sheet');
  const town = page?.querySelector<HTMLElement>('.property-town'), filters = page?.querySelector<HTMLElement & { value?: string[] }>('[data-map-filters]');
  if (!page || !sheet || !town || !filters) return;
  const markers = [...page.querySelectorAll<HTMLButtonElement>('.property-town__marker')];
  // The town goes as far as it passes the window at each side.
  let x = 0;
  const slide = (to: number) => {
    const past = Math.max(0, (town.offsetWidth - page.clientWidth) / 2);
    x = Math.max(-past, Math.min(past, to));
    town.style.setProperty('--town-x', `${x}px`);
  };
  const center = (marker: HTMLElement) => slide(town.offsetWidth / 2 - marker.offsetLeft - marker.offsetWidth / 2);
  const choose = (marker: HTMLButtonElement) => {
    const place = PLACES[Number(marker.dataset.place)]!;
    if (marker.getAttribute('aria-pressed') !== 'true') {
      for (const one of markers) one.setAttribute('aria-pressed', String(one === marker));
      sheet.innerHTML = placeSheet(place, localCatalogPhotoUrl);
      sheet.setAttribute('headline', place.name);
      // Closed, it comes with the sheet.
      if (sheet.hasAttribute('open')) appear(...sheet.children);
      center(marker);
    }
    if (!sheet.hasAttribute('open')) sheet.show?.();
  };
  const onClick = (event: Event) => { const marker = (event.target as Element).closest<HTMLButtonElement>('.property-town__marker'); if (marker && !dragged) choose(marker); };
  // A marker reached with the keyboard comes into the window: the town slides, the window itself never scrolls.
  const onFocus = (event: Event) => {
    const marker = (event.target as Element).closest<HTMLElement>('.property-town__marker');
    if (marker?.matches(':focus-visible')) center(marker);
  };
  const onScroll = () => { page.scrollLeft = page.scrollTop = 0; };
  // Dragged sideways, the town follows, at the stage's zoom; a press that moved is not a marker's.
  let drag: { id: number; from: number; x: number; zoom: number } | null = null, dragged = false;
  const onDown = (event: PointerEvent) => {
    dragged = false;
    if (event.button === 0) drag = { id: event.pointerId, from: event.clientX, x, zoom: page.getBoundingClientRect().width / page.offsetWidth || 1 };
  };
  const onMove = (event: PointerEvent) => {
    if (drag?.id !== event.pointerId) return;
    const by = event.clientX - drag.from;
    if (!dragged && Math.abs(by) < 6) return;
    if (!dragged) { dragged = true; page.setPointerCapture(event.pointerId); town.dataset.dragging = ''; }
    slide(drag.x + by / drag.zoom);
  };
  const onUp = (event: PointerEvent) => { if (drag?.id === event.pointerId) { drag = null; delete town.dataset.dragging; } };
  const onFilter = () => {
    const wanted = filters.value ?? [];
    for (const marker of markers) marker.hidden = !wanted.every(one => marker.dataset.fits!.split(' ').includes(one));
  };
  const events = new AbortController(), { signal } = events;
  page.addEventListener('click', onClick, { signal });
  page.addEventListener('scroll', onScroll, { signal });
  town.addEventListener('focusin', onFocus, { signal });
  town.addEventListener('pointerdown', onDown, { signal });
  for (const [type, handler] of [['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp]] as const) page.addEventListener(type, handler, { signal });
  filters.addEventListener('change', onFilter, { signal });
  return () => events.abort();
};

export const define = (visual?: Element): void | (() => void) => {
  // The app under the sheet, on material's scaffold with its bar.
  if (visual?.querySelector('m-scaffold')) void import('./scaffold').then(scene => scene.define());
  if (visual?.querySelector('m-app-bar')) void import('./app-bar').then(scene => scene.define());
  defineButtonCard();
  // The sheets' content: lists, clickable cards and dividers (component-properties.ts); their apps: chips and icon
  // buttons (sheet-screens.ts).
  defineList();
  defineCard();
  defineDivider();
  defineChipsCard();
  defineIconButtonCard();
  defineProgress();
  defineBottomSheet();
  void customElements.whenDefined('m-bottom-sheet').then(() => {
    for (const sheet of document.querySelectorAll('.property-app--sheet m-bottom-sheet')) fitStage(sheet);
  });
  // The restaurant's photos.
  if (visual?.querySelector('m-carousel')) void import('./carousel').then(scene => scene.define());
  if (!visual) return;
  const undo = [runActions(visual), pickPlaces(visual)];
  return () => { for (const step of undo) step?.(); };
};
