// The scroll fields card and overview figures: <m-scroll-field>.
import 'material/elements/css/scroll-field';
import { defineScrollField } from 'material/components/scroll-field/element';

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

export type TempUnit = '°F' | '°C';
export const FAHRENHEIT_VALUES: readonly number[] = Array.from({ length: 51 }, (_, i) => 50 + i);
export const CELSIUS_VALUES: readonly number[] = Array.from({ length: 29 }, (_, i) => 10 + i);

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

export function convertTemperature(value: number, from: TempUnit, to: TempUnit): number {
  if (from === to) return value;
  return to === '°C'
    ? clamp(Math.round((value - 32) * 5 / 9), CELSIUS_VALUES[0]!, CELSIUS_VALUES.at(-1)!)
    : clamp(Math.round(value * 9 / 5 + 32), FAHRENHEIT_VALUES[0]!, FAHRENHEIT_VALUES.at(-1)!);
}

export function formatTempReadout(value: number, unit: TempUnit): string {
  const other: TempUnit = unit === '°F' ? '°C' : '°F';
  return `${value} ${unit} · ${convertTemperature(value, unit, other)} ${other}`;
}

export interface ScrollFieldValueHost extends EventTarget {
  value?: string | number;
  values?: readonly (string | number)[];
  getAttribute(name: string): string | null;
}

export function wireScrollTempDemo(
  tempField: ScrollFieldValueHost,
  unitField: ScrollFieldValueHost,
  readout: Pick<HTMLElement, 'textContent'>,
): void {
  let unit: TempUnit = (unitField.value ?? unitField.getAttribute('value')) === '°C' ? '°C' : '°F';
  let syncing = false;
  const readTemp = (): number => {
    const raw = tempField.value ?? tempField.getAttribute('value');
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : (unit === '°C' ? 22 : 72);
  };
  const updateReadout = (value = readTemp()) => {
    readout.textContent = formatTempReadout(value, unit);
  };
  const onTemp = () => {
    if (syncing) return;
    updateReadout();
  };
  tempField.addEventListener('input', onTemp);
  tempField.addEventListener('change', onTemp);
  unitField.addEventListener('change', () => {
    const nextUnit: TempUnit = (unitField.value ?? unitField.getAttribute('value')) === '°C' ? '°C' : '°F';
    if (nextUnit === unit) return;
    const converted = convertTemperature(readTemp(), unit, nextUnit);
    unit = nextUnit;
    syncing = true;
    try {
      tempField.values = nextUnit === '°C' ? [...CELSIUS_VALUES] : [...FAHRENHEIT_VALUES];
      tempField.value = converted;
    } finally {
      syncing = false;
    }
    updateReadout(converted);
  });
  updateReadout();
}

export const define = (visual?: Element): void => {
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

  // Wire the Overview temperature/unit live conversion demo.
  for (const demo of visual?.querySelectorAll<HTMLElement>('[data-scroll-temp-demo]') ?? []) {
    if (demo.dataset.wired) continue;
    const tempField = demo.querySelector<HTMLElement & ScrollFieldValueHost>('[data-scroll-temp-value]');
    const unitField = demo.querySelector<HTMLElement & ScrollFieldValueHost>('[data-scroll-temp-unit]');
    const readout = demo.querySelector<HTMLElement>('[data-scroll-temp-readout]');
    if (!tempField || !unitField || !readout) continue;
    demo.dataset.wired = 'true';
    wireScrollTempDemo(tempField, unitField, readout);
  }
};
