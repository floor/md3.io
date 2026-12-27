// The date picker page's new event (src/server/picker-screens.ts): the plan of the day chosen, with the event in it.
import 'material/elements/css/progress';
import 'material/elements/css/button';
import 'material/elements/css/icon-button';
import 'material/elements/css/datepicker';
import { defineDatepicker } from 'material/elements';
import { sizeClass } from '../../shared/device-stage';
import { $ } from './app-rows';
import { appear } from './motion';
import { keepInPlace } from './surface';

type Picker = HTMLElement & { value: string; show: () => void; close: () => void };

/** Runs the app of a figure; returns its undo. */
export const runEventApp = (app: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop;
  const picker = $<Picker>(app, 'm-datepicker'), save = $(app, '[data-save]').firstChild as Text;
  const title = $<HTMLElement & { value: string }>(app, '[data-event-title]'), place = $<HTMLElement & { value: string }>(app, '[data-event-place]');
  defineDatepicker();
  for (const scene of [import('./scaffold'), import('./text-field'), import('./list'), import('./app-bar')]) void scene.then(({ define }) => define());
  void import('./icon-button').then(({ define }) => define(app));

  // Its dialog would keep the page from scrolling: it is over the device's screen alone.
  let scrolls = '';
  picker.addEventListener('open', () => { document.body.style.overflow = scrolls; }, { signal });
  const settled = () => requestAnimationFrame(() => requestAnimationFrame(() => { picker.inert = false; }));
  // The window is the device, whose width the reader changes: a dialog on a compact one, docked on a larger one. It opens
  // again in its new form, over the screen and not the page, and leaves the focus where it is.
  const fit = () => {
    const variant = sizeClass(app.offsetWidth) === 'Compact' ? 'modal' : 'docked';
    if (picker.getAttribute('variant') === variant) return;
    picker.inert = true;
    picker.close();
    picker.setAttribute('variant', variant);
    keepInPlace(picker.shadowRoot!);
    scrolls = document.body.style.overflow;
    picker.show();
    settled();
  };
  const observer = new ResizeObserver(fit);
  observer.observe(app);
  signal.addEventListener('abort', () => observer.disconnect());
  settled();
  // A press on the scrim, which is the app's own here.
  app.addEventListener('click', event => { if (event.target === app) picker.close(); }, { signal });

  const row = $(app, '[data-event-new]'), days = [...app.querySelectorAll<HTMLElement>('[data-weekday]')];
  const changed = () => { if (save.data !== 'Save') save.data = 'Save'; };
  picker.addEventListener('change', () => {
    if (!picker.value) return;
    const date = new Date(`${picker.value}T00:00`);
    $(app, '[data-event-day]').textContent = date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    for (const day of days) day.hidden = Number(day.dataset.weekday) !== date.getDay();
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
