// The scroll fields card and overview figures: <m-scroll-field>.
import 'material/elements/css/scroll-field';
import { defineScrollField } from 'material/components/scroll-field/element';
import { SETTINGS_MONTHS, daysInMonth } from '../../shared/content/scroll-fields';
import { glide } from './motion';
import { runFieldsApp } from './scroll-app';

export interface ScrollFieldModeHost {
  mode?: string;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
}

function readScrollFieldMode(field: ScrollFieldModeHost): string {
  return field.mode ?? field.getAttribute('mode') ?? 'scroll';
}

/** Prefer the live mode so self-transitions (e.g. Escape) stay in sync. */
export function toggleScrollFieldMode(field: ScrollFieldModeHost, current = readScrollFieldMode(field)): 'scroll' | 'input' {
  const next: 'scroll' | 'input' = current === 'input' ? 'scroll' : 'input';
  field.mode = next;
  field.setAttribute('mode', next);
  return next;
}

export function wireScrollFieldModeToggle(
  field: ScrollFieldModeHost & EventTarget,
  button: Pick<HTMLElement, 'setAttribute'> & EventTarget,
): void {
  const sync = (mode: string) => {
    if (field.getAttribute('mode') !== mode) field.setAttribute('mode', mode);
    button.setAttribute('aria-pressed', String(mode === 'input'));
  };
  field.addEventListener('mode', (event: Event) => {
    const detailMode = (event as CustomEvent<{ mode?: string }>).detail?.mode;
    sync(detailMode ?? field.mode ?? 'scroll');
  });
  // The press can blur the field and switch it back to scroll before click.
  let modeAtPress: string | undefined;
  button.addEventListener('pointerdown', event => {
    const pointer = event as PointerEvent;
    if (pointer.isPrimary && pointer.button === 0) modeAtPress = readScrollFieldMode(field);
  });
  button.addEventListener('pointercancel', () => { modeAtPress = undefined; });
  button.addEventListener('click', event => {
    const mode = (event as MouseEvent).detail > 0 ? modeAtPress : undefined;
    modeAtPress = undefined;
    sync(toggleScrollFieldMode(field, mode));
  });
}

/** A settings-card recipe's field: its value, and the values it can take. */
interface SettingsField extends HTMLElement {
  value?: string;
  values?: unknown;
}

/**
 * The settings-card recipe (the owner, 2026-12-16): one row open at a time, its scroll fields inline.
 * The Date row's days follow its month and year (leap years included); the Time row's minutes loop;
 * the Heart rate row's toggle beside its field switches it to keyboard input (wireScrollFieldModeToggle).
 */
function wireSettingsCard(card: Element): void {
  const rows = [...card.querySelectorAll<HTMLElement>('[data-settings-row]')];
  const panels = new Map([...card.querySelectorAll<HTMLElement>('[data-settings-panel]')].map(panel => [panel.dataset.settingsPanel!, panel]));
  const rowOf = (key: string) => rows.find(row => row.dataset.settingsRow === key);
  const open = (key: string | null) => glide(rows.map(row => row.closest<HTMLElement>('m-list') ?? row), () => {
    for (const row of rows) {
      const mine = row.dataset.settingsRow === key;
      if (mine === (row.getAttribute('aria-expanded') === 'true')) continue;
      row.setAttribute('aria-expanded', String(mine));
      panels.get(row.dataset.settingsRow!)!.hidden = !mine;
    }
  });
  const activate = (row: HTMLElement) => open(row.getAttribute('aria-expanded') === 'true' ? null : row.dataset.settingsRow ?? null);
  for (const row of rows) {
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => activate(row));
    // A disclosure row: it opens on Enter and Space as on click.
    row.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      activate(row);
    });
  }
  const field = (key: string, name: string) => panels.get(key)!.querySelector<SettingsField>(`[data-settings-field="${name}"]`)!;
  const readout = (key: string, text: string) => rowOf(key)!.setAttribute('trailing-text', text);
  // Date: the days follow the month (and its year's leap day).
  const day = field('date', 'day'), month = field('date', 'month'), year = field('date', 'year');
  const syncDate = () => {
    const days = daysInMonth(Number(year.value), SETTINGS_MONTHS.indexOf(String(month.value)));
    const current = Number(day.value);
    day.values = Array.from({ length: days }, (_, index) => String(index + 1));
    if (current > days) day.value = String(days);
    readout('date', `${month.value} ${day.value}, ${year.value}`);
  };
  for (const part of [day, month, year]) part.addEventListener('change', syncDate);
  // Time and Heart rate: their rows read back what their fields chose.
  const hour = field('time', 'hour'), minute = field('time', 'minute'), period = field('time', 'period');
  const syncTime = () => readout('time', `${hour.value}:${minute.value} ${period.value}`);
  for (const part of [hour, minute, period]) part.addEventListener('change', syncTime);
  const heart = panels.get('heart')!.querySelector<SettingsField>('m-scroll-field')!;
  heart.addEventListener('change', () => readout('heart', `${heart.value} bpm`));
}

type TemperatureField = HTMLElement & { value?: unknown };
const toFahrenheit = (celsius: number) => Math.round(celsius * 9 / 5 + 32);
const toCelsius = (fahrenheit: number) => Math.round((fahrenheit - 32) * 5 / 9);
const steps = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i).join(',');

/** A temperature beside its unit (°C, °F): changing the unit converts the temperature and its range, one degree a step. */
export function wireTemperatureUnit(temperature: TemperatureField, unit: TemperatureField): void {
  const range = (temperature.getAttribute('values') ?? '').split(',').map(Number).filter(Number.isFinite);
  if (!range.length) return;
  const unitOf = () => String(unit.value ?? unit.getAttribute('value'));
  let shown = unitOf();
  const low = Math.min(...range), high = Math.max(...range);
  const celsius = shown === '°F' ? [toCelsius(low), toCelsius(high)] : [low, high];
  unit.addEventListener('change', () => {
    const next = unitOf();
    if (next === shown) return;
    const value = Number(temperature.value ?? temperature.getAttribute('value'));
    const fahrenheit = next === '°F';
    const [from, to] = fahrenheit ? celsius.map(toFahrenheit) as [number, number] : celsius as [number, number];
    temperature.setAttribute('values', steps(from, to));
    temperature.value = Number.isFinite(value) ? (fahrenheit ? toFahrenheit(value) : toCelsius(value)) : from;
    shown = next;
  });
}

export const define = (visual?: Element): void | (() => void) => {
  defineScrollField();
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.querySelector('m-divider')) void import('./divider').then(scene => scene.define());
  if (visual?.querySelector('m-chips')) void import('./chips').then(scene => scene.define());
  if (visual?.querySelector('m-icon-button')) void import('./icon-button').then(scene => scene.define());
  if (visual?.querySelector('m-button')) void import('./button').then(scene => scene.define());

  // Wire the keyboard-input toggle icon button next to its paired scroll field.
  for (const pair of visual?.querySelectorAll('[data-scroll-toggle-pair]') ?? []) {
    const button = pair.querySelector('[data-scroll-mode-toggle]') as HTMLElement | null;
    const field = pair.querySelector('m-scroll-field') as (HTMLElement & ScrollFieldModeHost) | null;
    if (!button || !field || button.dataset.wired) continue;
    button.dataset.wired = 'true';
    wireScrollFieldModeToggle(field, button);
  }

  // The settings-card recipe: rows that open one at a time onto their fields.
  for (const card of visual?.querySelectorAll('[data-scroll-settings-card]') ?? []) {
    if ((card as HTMLElement).dataset.wired) continue;
    (card as HTMLElement).dataset.wired = 'true';
    wireSettingsCard(card);
  }

  // A temperature and its unit (the thermostat): °C is not °F.
  for (const form of visual?.querySelectorAll<HTMLElement>('[data-scroll-temperature]') ?? []) {
    const [temperature, unit] = form.querySelectorAll<TemperatureField>('m-scroll-field');
    if (!temperature || !unit || form.dataset.wired) continue;
    form.dataset.wired = 'true';
    wireTemperatureUnit(temperature, unit);
  }
  const app = visual?.querySelector<HTMLElement>('[data-fields-app]');
  if (app) return runFieldsApp(app);
};
