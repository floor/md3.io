import type { ScrollFieldConfig } from 'material/components/scroll-field';
import { type ComponentState, bool, choose, disabled, pick, section, string, text, toggle } from './types';

/** The settings-card recipe's months, as its Date field names them (three letters, as the Month example). */
export const SETTINGS_MONTHS: readonly string[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** The days a month has, leap years included, by its index (0 is January). */
export const daysInMonth = (year: number, monthIndex: number): number => new Date(year, monthIndex + 1, 0).getDate();

const VALUE_SETS = {
  numbers: {
    values: Array.from({ length: 60 }, (_, i) => i),
    value: 15,
    format: (v: number | string) => String(v).padStart(2, '0'),
    formatCode: "(v) => String(v).padStart(2, '0')",
  },
  decimals: {
    values: Array.from({ length: 101 }, (_, i) => Number((i * 0.1).toFixed(1))),
    value: 2.5,
    format: (v: number | string) => Number(v).toFixed(1),
    formatCode: '(v) => Number(v).toFixed(1)',
  },
  strings: {
    values: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    value: 'M',
    format: (v: number | string) => String(v),
    formatCode: undefined,
  },
  steps: {
    values: Array.from({ length: 40 }, (_, i) => (i + 1) * 50),
    value: 450,
    format: (v: number | string) => Number(v).toLocaleString('en'),
    formatCode: "(v) => Number(v).toLocaleString('en')",
  },
} as const;

export const scrollFieldFormatCode = (state: ComponentState): string | undefined =>
  VALUE_SETS[pick(state, 'valuesSet', ['numbers', 'decimals', 'strings', 'steps'], 'numbers')].formatCode;

export const scrollFieldsComponent = {
  group: 'Selection & input',
  name: 'Scroll fields',
  factory: 'createScrollField',
  variable: 'field',
  description: 'Select a value from a finite or looping list by dragging, scrolling, using the keyboard, or typing.',
  summary: 'Snapping scroll selectors with optional text input.',
  styles: ['scroll-field'],
  previewStyles: ['card', 'list', 'divider'],
  scenarios: [],
  controls: [
    ...section('Appearance', [
      choose('size', 'Size', ['small', 'medium', 'large', 'auto'], 'medium'),
      choose('sizing', 'Sizing', ['hug', 'fill', 'fixed'], 'hug'),
    ]),
    ...section('Content', [
      choose('valuesSet', 'Values', ['numbers', 'decimals', 'strings', 'steps'], 'numbers'),
      text('label', 'Label', 'Minutes'),
    ]),
    ...section('Behavior', [
      toggle('loop', 'Loop', true),
      toggle('textInput', 'Text input', true),
      choose('mode', 'Mode', ['scroll', 'input'], 'scroll'),
      toggle('error', 'Error'),
      disabled,
    ]),
  ],
  config: (state: ComponentState): ScrollFieldConfig => {
    const preset = VALUE_SETS[pick(state, 'valuesSet', ['numbers', 'decimals', 'strings', 'steps'], 'numbers')];
    return {
      label: string(state, 'label'),
      values: preset.values,
      value: preset.value,
      format: preset.format,
      size: pick(state, 'size', ['small', 'medium', 'large', 'auto'], 'medium'),
      sizing: pick(state, 'sizing', ['hug', 'fill', 'fixed'], 'hug'),
      loop: bool(state, 'loop'),
      textInput: bool(state, 'textInput'),
      mode: pick(state, 'mode', ['scroll', 'input'], 'scroll'),
      ...(bool(state, 'error') ? { error: 'Out of range' } : {}),
      ...(bool(state, 'disabled') ? { disabled: true } : {}),
    };
  },
};
