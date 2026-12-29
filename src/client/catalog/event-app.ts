// The date picker page's new event (src/server/picker-screens.ts): the plan of the day chosen, with the event in it.
import 'material/elements/css/progress';
import 'material/elements/css/button';
import 'material/elements/css/icon-button';
import 'material/elements/css/datepicker';
import { defineDatepicker } from 'material/elements';
import { sizeClass } from '../../shared/device-stage';
import { $ } from './app-rows';
import { appear } from './motion';
import { keepFocus, keepInPlace } from './surface';

type Picker = HTMLElement & { value: string; show: () => void; close: () => void };

/** Runs the app of a figure; returns its undo. */
export const runEventApp = (app: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop;
  const picker = $<Picker>(app, 'm-datepicker'), save = $(app, '[data-save]').firstChild as Text;
  const title = $<HTMLElement & { value: string }>(app, '[data-event-title]'), place = $<HTMLElement & { value: string }>(app, '[data-event-place]');
  defineDatepicker();
  for (const scene of [import('./scaffold'), import('./text-field'), import('./list'), import('./app-bar')]) void scene.then(({ define }) => define());
  void import('./icon-button').then(({ define }) => define(app));

  const settled = () => requestAnimationFrame(() => requestAnimationFrame(() => { picker.inert = false; }));
  // The window is the device, whose width the reader changes: a dialog on a compact one, docked on a larger one. It opens
  // on arrival, and again in its new form, over the screen and not the page.
  let shown = '', scrolls: string | undefined;
  const fit = () => {
    const variant = sizeClass(app.offsetWidth) === 'Compact' ? 'modal' : 'docked';
    if (shown === variant) return;
    shown = variant;
    keepFocus(() => {
      picker.inert = true;
      picker.close();
      if (picker.getAttribute('variant') !== variant) picker.setAttribute('variant', variant);
      const root = picker.shadowRoot!;
      keepInPlace(root);
      // The dialog locks the page's scrolling once it is up; the page keeps its own.
      for (const dialog of root.querySelectorAll('dialog')) {
        const up = dialog.showModal;
        dialog.showModal = () => { scrolls = document.body.style.overflow; up.call(dialog); };
      }
      picker.show();
    });
    settled();
  };
  picker.addEventListener('open', () => {
    if (scrolls !== undefined) document.body.style.overflow = scrolls;
    scrolls = undefined;
  }, { signal });
  const observer = new ResizeObserver(fit);
  observer.observe(app);
  signal.addEventListener('abort', () => observer.disconnect());
  // A press on the scrim, which is the app's own here.
  app.addEventListener('click', event => { if (event.target === app) picker.close(); }, { signal });

  const row = $(app, '[data-event-new]'), days = [...app.querySelectorAll<HTMLElement>('[data-weekday]')];
  const changed = () => { if (save.data !== 'Save') save.data = 'Save'; };
  picker.addEventListener('change', () => {
    // A field cleared has no day.
    const date = picker.value ? new Date(`${picker.value}T00:00`) : null;
    $(app, '[data-event-day]').textContent = date?.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) ?? 'No date yet';
    for (const day of days) day.hidden = Number(day.dataset.weekday) !== date?.getDay();
    $(app, '[data-event-dated]').hidden = !date;
    appear($(app, '[data-event-plan]'));
    changed();
  }, { signal });
  for (const field of [title, place]) field.addEventListener('input', () => {
    row.setAttribute('headline', title.value || 'New event');
    row.setAttribute('supporting-text', place.value ? `7:30 PM, ${place.value}` : '7:30 PM');
    changed();
  }, { signal });
  $(app, '[data-save]').addEventListener('click', () => { save.data = 'Saved'; }, { signal });
  return () => stop.abort();
};
