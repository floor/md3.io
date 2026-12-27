// The scroll fields page's apps (src/server/scroll-screens.ts): the heating of the room chosen, an alert's date and time, and a camera
// whose picture shows what its three values do.
import { SETTINGS_MONTHS, daysInMonth } from '../../shared/content/scroll-fields';
import { $, pressed } from './app-rows';
import { appear, unfold } from './motion';

type Field = HTMLElement & { value?: unknown; values?: unknown; mode?: string };
const valueOf = (field: Field) => field.value ?? field.getAttribute('value');
const numberOf = (field: Field) => Number(valueOf(field));
const set = (field: Field, value: number) => { field.value = value; field.setAttribute('value', String(value)); };

const home = (scene: HTMLElement, [temperature, unit]: Field[], signal: AbortSignal) => {
  const list = $(scene, 'm-list'), rows = [...list.children] as HTMLElement[];
  let room = rows[0]!;
  // The rooms keep °C; what shows follows the unit, which converts the field by itself (scroll-fields.ts).
  const shown = (celsius: string) => (valueOf(unit!) === '°F' ? Math.round(Number(celsius) * 9 / 5 + 32) : Math.round(Number(celsius)));
  const show = () => {
    for (const row of rows) {
      const { now, set: wanted } = row.dataset as { now: string; set: string }, heats = Number(now) < Number(wanted);
      row.setAttribute('trailing-text', `${shown(wanted)}°`);
      row.setAttribute('supporting-text', heats ? 'Heating' : 'Off');
      if (row !== room) continue;
      $(scene, '[data-room]').textContent = row.getAttribute('value');
      $(scene, '[data-status]').textContent = `${shown(now)}° now, heating ${heats ? `to ${shown(wanted)}°` : 'off'}`;
    }
  };
  temperature!.addEventListener('change', () => {
    const value = numberOf(temperature!);
    // A unit's change converts the field too: the room keeps its temperature.
    if (value === shown(room.dataset.set!)) return;
    room.dataset.set = String(valueOf(unit!) === '°F' ? (value - 32) * 5 / 9 : value);
    show();
  }, { signal });
  unit!.addEventListener('change', show, { signal });
  list.addEventListener('activate', event => {
    room = rows.find(row => row.getAttribute('value') === (event as CustomEvent<{ value: string }>).detail.value) ?? room;
    set(temperature!, shown(room.dataset.set!));
    show();
  }, { signal });
};

const alert = (scene: HTMLElement, [month, day, year]: Field[], signal: AbortSignal) => {
  const parts = [...scene.querySelectorAll<HTMLElement>('[data-part]')], picker = $<Field>(scene, 'm-timepicker');
  // A list takes its row's button into its own root.
  const button = (name: string) => { const list = $(scene, `[data-part="${name}"] > m-list`); return list.querySelector('m-button') ?? list.shadowRoot!.querySelector('m-button')!; };
  scene.addEventListener('click', event => {
    const name = pressed(event, '[data-sets]')?.dataset.sets;
    if (!name) return;
    // One row's fields at a time; its button closes them too.
    const changing = parts.filter(part => part.dataset.part === name || part.hasAttribute('data-shown'));
    for (const part of changing) button(part.dataset.part!).setAttribute('aria-expanded', String(part.toggleAttribute('data-shown')));
    unfold(changing.map(part => [$(part, '.property-alert__fields'), part.hasAttribute('data-shown')]));
  }, { signal });
  const setDate = () => {
    const at = SETTINGS_MONTHS.indexOf(String(valueOf(month!))), days = daysInMonth(numberOf(year!), at), chosen = Math.min(numberOf(day!), days);
    day!.values = Array.from({ length: days }, (_, index) => index + 1);
    if (chosen !== numberOf(day!)) set(day!, chosen);
    button('date').textContent = new Date(numberOf(year!), at, chosen).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };
  for (const field of [month!, day!, year!]) field.addEventListener('change', setDate, { signal });
  for (const type of ['input', 'change']) picker.addEventListener(type, () => {
    const [hours, minutes] = String(valueOf(picker)).split(':') as [string, string];
    button('time').textContent = `${Number(hours) % 12 || 12}:${minutes} ${Number(hours) < 12 ? 'AM' : 'PM'}`;
  }, { signal });
};

const camera = (scene: HTMLElement, [iso, shutter, aperture]: Field[], signal: AbortSignal) => {
  const view = $<HTMLImageElement>(scene, '[data-view]'), last = $(scene, '[data-last]');
  // In stops from ISO 400, 1/250 s and f/4: twice the light is one more.
  const show = () => {
    const stops = Math.log2(numberOf(iso!) / 400) + Math.log2(250 / numberOf(shutter!)) - 2 * Math.log2(numberOf(aperture!) / 4), exposure = Math.round(stops);
    view.style.filter = exposure ? `brightness(${2 ** (exposure * 0.45)})` : '';
    $(scene, '[data-exposure]').textContent = `Exposure ${exposure > 0 ? '+' : exposure < 0 ? '−' : ''}${Math.abs(exposure)}`;
  };
  for (const field of [iso!, shutter!, aperture!]) field.addEventListener('change', show, { signal });
  $(scene, '[data-shoot]').addEventListener('click', () => {
    const shot = (view.closest('picture') ?? view).cloneNode(true) as HTMLElement, image = shot.matches('img') ? shot : $(shot, 'img');
    for (const name of ['data-view', 'loading']) image.removeAttribute(name);
    image.setAttribute('alt', 'The last photo');
    last.replaceChildren(shot);
    appear(view, last);
  }, { signal });
};

const APPS: Record<string, (scene: HTMLElement, fields: Field[], signal: AbortSignal) => void> = { home, alert, camera };

/** Runs the app of a figure; returns its undo. */
export const runFieldsApp = (scene: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop, fields = [...scene.querySelectorAll<Field>('m-scroll-field')];
  void import('./scaffold').then(screen => screen.define(scene));
  if (scene.querySelector('m-app-bar')) void import('./app-bar').then(bar => bar.define());
  if (scene.querySelector('m-switch')) void import('./switch').then(toggle => toggle.define());
  if (scene.querySelector('m-timepicker')) void import('./inline-picker').then(picker => picker.define());
  APPS[scene.dataset.fieldsApp!]!(scene, fields, signal);
  // The button types a value in the field used last; the field scrolls again once it is left.
  let used = fields[0]!;
  for (const field of fields) for (const type of ['pointerdown', 'focusin']) field.addEventListener(type, () => { used = field; }, { signal });
  scene.querySelector('[data-type-value]')?.addEventListener('click', () => { used.mode = 'input'; used.setAttribute('mode', 'input'); }, { signal });
  return () => stop.abort();
};
