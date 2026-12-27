// The scroll fields page's apps (src/server/scroll-screens.ts): the heating of the room chosen, a person's measurements, and a camera
// whose picture shows what its three values do; and the time picker page's alert.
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

/** A button's words, and whether they are new. Its text itself is changed: one whose text is replaced while it is pressed is not clicked. */
const write = (button: HTMLElement, text: string) => {
  const words = button.firstChild as Text;
  if (words.data === text) return false;
  words.data = text;
  return true;
};

/** Rows that open onto their fields, one at a time; gives what is in a row, which its list has taken into its own root. */
const settings = (scene: HTMLElement, signal: AbortSignal, opened?: (part: HTMLElement) => void) => {
  const parts = [...scene.querySelectorAll<HTMLElement>('[data-part]')];
  const inRow = (name: string, selector: string) => { const list = $(scene, `[data-part="${name}"] > m-list`); return list.querySelector<HTMLElement>(selector) ?? list.shadowRoot?.querySelector<HTMLElement>(selector); };
  scene.addEventListener('click', event => {
    const name = pressed(event, '[data-sets]')?.dataset.sets;
    if (!name) return;
    // The open row's button closes it too.
    const changing = parts.filter(part => part.dataset.part === name || part.hasAttribute('data-shown'));
    for (const part of changing) {
      const open = part.toggleAttribute('data-shown'), typing = inRow(part.dataset.part!, '[data-types]');
      inRow(part.dataset.part!, 'm-button')!.setAttribute('aria-expanded', String(open));
      if (typing) typing.hidden = !open;
      if (open) opened?.(part);
    }
    unfold(changing.map(part => [$(part, '.property-setting__fields'), part.hasAttribute('data-shown')]));
  }, { signal });
  /** What a row says, and whether that is new. */
  const say = (name: string, text: string) => write(inRow(name, 'm-button')!, text);
  return { say };
};

const alert = (scene: HTMLElement, [month, day, year]: Field[], signal: AbortSignal) => {
  const picker = $<Field>(scene, 'm-timepicker'), { say } = settings(scene, signal);
  const setDate = () => {
    const at = SETTINGS_MONTHS.indexOf(String(valueOf(month!))), days = daysInMonth(numberOf(year!), at), chosen = Math.min(numberOf(day!), days);
    day!.values = Array.from({ length: days }, (_, index) => index + 1);
    if (chosen !== numberOf(day!)) set(day!, chosen);
    say('date', new Date(numberOf(year!), at, chosen).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }));
  };
  for (const field of [month!, day!, year!]) field.addEventListener('change', setDate, { signal });
  for (const type of ['input', 'change']) picker.addEventListener(type, () => {
    const [hours, minutes] = String(valueOf(picker)).split(':') as [string, string];
    say('time', `${Number(hours) % 12 || 12}:${minutes} ${Number(hours) < 12 ? 'AM' : 'PM'}`);
  }, { signal });
};

const measurements = (scene: HTMLElement, [pounds, kilograms, feet, inches, centimeters]: Field[], signal: AbortSignal) => {
  let metric = false, used = feet!;
  const fields = [pounds!, kilograms!, feet!, inches!, centimeters!], save = $(scene, '[data-save]');
  const fieldsOf = (part: Element) => [...part.querySelectorAll<Field>(`[data-unit="${metric ? 'metric' : 'imperial'}"] m-scroll-field`)];
  const { say } = settings(scene, signal, part => { used = fieldsOf(part)[0] ?? used; });
  // Kept in kilograms and centimeters, as chosen: a change of units and back gives the same numbers.
  let weight = numberOf(pounds!) * 0.45359237, height = (numberOf(feet!) * 12 + numberOf(inches!)) * 2.54;
  const said = () => {
    const heavy = say('weight', metric ? `${valueOf(kilograms!)} kg` : `${valueOf(pounds!)} lbs`);
    const tall = say('height', metric ? `${valueOf(centimeters!)} cm` : `${valueOf(feet!)}' ${valueOf(inches!)}"`);
    if (heavy || tall) write(save, 'Save');
  };
  const convert = () => {
    if (metric) { set(kilograms!, Math.round(weight)); set(centimeters!, Math.round(height)); return; }
    const tall = Math.round(height / 2.54);
    set(pounds!, Math.round(weight / 0.45359237));
    set(feet!, Math.floor(tall / 12));
    set(inches!, tall % 12);
  };
  let converting = false;
  for (const field of fields) {
    field.addEventListener('change', () => {
      if (converting) return;
      used = field;
      if (field === kilograms) weight = numberOf(field);
      else if (field === pounds) weight = numberOf(field) * 0.45359237;
      else height = field === centimeters ? numberOf(field) : (numberOf(feet!) * 12 + numberOf(inches!)) * 2.54;
      said();
    }, { signal });
    for (const type of ['pointerdown', 'focusin']) field.addEventListener(type, () => { used = field; }, { signal });
  }
  $(scene, '[data-units]').addEventListener('change', event => {
    const { value } = (event as CustomEvent<{ value: string | string[] }>).detail;
    metric = String(value) === 'metric';
    say('units', metric ? 'Metric' : 'Imperial');
    for (const row of scene.querySelectorAll<HTMLElement>('[data-unit]')) row.hidden = row.dataset.unit !== (metric ? 'metric' : 'imperial');
    converting = true;
    convert();
    converting = false;
    said();
  }, { signal });
  // The keyboard types in the open row's field, the one used last; the field scrolls again once it is left.
  scene.addEventListener('click', event => { if (pressed(event, '[data-types]')) { used.mode = 'input'; used.setAttribute('mode', 'input'); } }, { signal });
  save.addEventListener('click', () => { write(save, 'Saved'); }, { signal });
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

const APPS: Record<string, (scene: HTMLElement, fields: Field[], signal: AbortSignal) => void> = { home, alert, measurements, camera };

/** Runs the app of a figure; returns its undo. */
export const runFieldsApp = (scene: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop, fields = [...scene.querySelectorAll<Field>('m-scroll-field')];
  void import('./scaffold').then(screen => screen.define(scene));
  if (scene.querySelector('m-app-bar')) void import('./app-bar').then(bar => bar.define());
  if (scene.querySelector('m-switch')) void import('./switch').then(toggle => toggle.define());
  if (scene.querySelector('m-button-group')) void import('./button-group').then(group => group.define());
  if (scene.querySelector('m-timepicker')) void import('./inline-picker').then(picker => picker.define());
  APPS[scene.dataset.fieldsApp!]!(scene, fields, signal);
  // The button types a value in the field used last; the field scrolls again once it is left.
  let used = fields[0]!;
  for (const field of fields) for (const type of ['pointerdown', 'focusin']) field.addEventListener(type, () => { used = field; }, { signal });
  scene.querySelector('[data-type-value]')?.addEventListener('click', () => { used.mode = 'input'; used.setAttribute('mode', 'input'); }, { signal });
  return () => stop.abort();
};
