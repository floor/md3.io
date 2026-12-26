// The scroll fields page's apps (src/server/scroll-screens.ts): the heating of the room chosen, a day's water, and a camera
// whose picture shows what its three values do.
import { $ } from './app-rows';

type Field = HTMLElement & { value?: unknown; values?: unknown; mode?: string };
const valueOf = (field: Field) => field.value ?? field.getAttribute('value');
const numberOf = (field: Field) => Number(valueOf(field));
const set = (field: Field, value: number) => { field.value = value; field.setAttribute('value', String(value)); };
const range = (from: number, to: number, step = 1) => Array.from({ length: (to - from) / step + 1 }, (_, index) => from + index * step);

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

/** One ounce, in ml. */
const OUNCE = 29.5735;
const water = (scene: HTMLElement, [amount, unit]: Field[], signal: AbortSignal) => {
  const list = $(scene, 'm-list'), progress = $<HTMLElement & { value: number }>(scene, 'm-progress'), goal = Number(progress.getAttribute('max'));
  let ounces = false, added = 0;
  const text = (ml: number) => Math.round(ounces ? ml / OUNCE : ml);
  const show = () => {
    const rows = [...list.children] as HTMLElement[], total = rows.reduce((sum, row) => sum + Number(row.dataset.ml), 0), name = ounces ? 'oz' : 'ml';
    for (const row of rows) row.setAttribute('trailing-text', `${text(Number(row.dataset.ml))} ${name}`);
    $(scene, '[data-total]').textContent = total < goal ? `${text(total)} of ${text(goal)} ${name}` : `${text(total)} ${name}, today's goal reached`;
    progress.value = Math.min(total, goal);
  };
  unit!.addEventListener('change', () => {
    if (ounces === (valueOf(unit!) === 'oz')) return;
    const value = numberOf(amount!);
    ounces = !ounces;
    amount!.values = ounces ? range(2, 34) : range(50, 1000, 50);
    set(amount!, ounces ? Math.max(2, Math.round(value / OUNCE)) : Math.max(50, Math.round(value * OUNCE / 50) * 50));
    show();
  }, { signal });
  $(scene, '[data-add]').addEventListener('click', () => {
    const row = document.createElement('m-list-item'), time = new Date();
    // A list knows its rows by their value: two glasses in a minute are two rows.
    row.setAttribute('value', `added-${++added}`);
    row.setAttribute('headline', 'Water');
    row.setAttribute('supporting-text', `${time.getHours()}:${String(time.getMinutes()).padStart(2, '0')}`);
    row.dataset.ml = String(numberOf(amount!) * (ounces ? OUNCE : 1));
    list.prepend(row);
    show();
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
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) view.animate({ opacity: [0, 1] }, { duration: 240, easing: 'ease-out' });
  }, { signal });
};

const APPS: Record<string, (scene: HTMLElement, fields: Field[], signal: AbortSignal) => void> = { home, water, camera };

/** Runs the app of a figure; returns its undo. */
export const runFieldsApp = (scene: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop, fields = [...scene.querySelectorAll<Field>('m-scroll-field')];
  void import('./scaffold').then(screen => screen.define(scene));
  if (scene.querySelector('m-app-bar')) void import('./app-bar').then(bar => bar.define());
  if (scene.querySelector('m-progress')) void import('./progress').then(progress => progress.define());
  APPS[scene.dataset.fieldsApp!]!(scene, fields, signal);
  // The button types a value in the field used last; the field scrolls again once it is left.
  let used = fields[0]!;
  for (const field of fields) for (const type of ['pointerdown', 'focusin']) field.addEventListener(type, () => { used = field; }, { signal });
  $(scene, '[data-type-value]').addEventListener('click', () => { used.mode = 'input'; used.setAttribute('mode', 'input'); }, { signal });
  return () => stop.abort();
};
