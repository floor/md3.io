import { describe, expect, test } from 'bun:test';
import { componentCode, initialComponentState } from '../src/shared/components';
import { toggleScrollFieldMode, wireScrollFieldModeToggle } from '../src/client/catalog/scroll-fields';
import { SETTINGS_MONTHS, daysInMonth } from '../src/shared/content/scroll-fields';

describe('the settings-card recipe', () => {
  test('its months are the three-letter set the page and the wiring share', () => {
    expect([...SETTINGS_MONTHS]).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
    expect(SETTINGS_MONTHS.indexOf('Feb')).toBe(1);
  });

  test('the days follow the month, leap years included', () => {
    expect(daysInMonth(2024, 1)).toBe(29);
    expect(daysInMonth(2025, 1)).toBe(28);
    expect(daysInMonth(2000, 1)).toBe(29);
    expect(daysInMonth(1900, 1)).toBe(28);
    expect(daysInMonth(2026, 3)).toBe(30);
    expect(daysInMonth(2026, 0)).toBe(31);
  });
});

describe('scroll-fields generated code', () => {
  test('imports createScrollField from its published opt-in module', async () => {
    const code = componentCode('scroll-fields', initialComponentState('scroll-fields'));
    expect(code).toContain("import { createScrollField } from 'material/components/scroll-field';");
    expect(code).not.toContain("import { createScrollField } from 'material';");
    const mod = await import('material/components/scroll-field');
    expect(typeof mod.createScrollField).toBe('function');
  });

  test('preserves the preset format function for numbers, decimals and stepped presets', () => {
    const base = initialComponentState('scroll-fields');
    expect(componentCode('scroll-fields', { ...base, valuesSet: 'numbers' }))
      .toContain("format: (v) => String(v).padStart(2, '0'),");
    expect(componentCode('scroll-fields', { ...base, valuesSet: 'decimals' }))
      .toContain('format: (v) => Number(v).toFixed(1),');
    expect(componentCode('scroll-fields', { ...base, valuesSet: 'steps' }))
      .toContain("format: (v) => Number(v).toLocaleString('en'),");
    expect(componentCode('scroll-fields', { ...base, valuesSet: 'strings' }))
      .not.toContain('format:');
  });

  test('toggleScrollFieldMode re-enters input mode after Escape leaves a stale host attribute', () => {
    const attrs = new Map<string, string>();
    const field = {
      mode: 'scroll',
      getAttribute: (name: string) => attrs.get(name) ?? null,
      setAttribute: (name: string, value: string) => { attrs.set(name, value); },
    };
    // Click 1: scroll -> input
    expect(toggleScrollFieldMode(field)).toBe('input');
    expect(field.mode).toBe('input');
    expect(attrs.get('mode')).toBe('input');
    // Escape inside the field returns live mode to scroll without clearing the host attribute
    field.mode = 'scroll';
    // Click 2: must re-enter input mode instead of writing scroll again
    expect(toggleScrollFieldMode(field)).toBe('input');
    expect(field.mode).toBe('input');
    expect(attrs.get('mode')).toBe('input');
  });
});

describe('scroll field keyboard-input toggle', () => {
  function pair() {
    const fieldAttributes = new Map<string, string>([['mode', 'input']]);
    const buttonAttributes = new Map<string, string>([['aria-pressed', 'true']]);
    const field = Object.assign(new EventTarget(), {
      mode: 'input',
      getAttribute: (name: string) => fieldAttributes.get(name) ?? null,
      setAttribute: (name: string, value: string) => { fieldAttributes.set(name, value); },
    });
    const button = Object.assign(new EventTarget(), {
      setAttribute: (name: string, value: string) => { buttonAttributes.set(name, value); },
    });
    wireScrollFieldModeToggle(field, button);
    const pressPointer = () => button.dispatchEvent(Object.assign(new Event('pointerdown'), { isPrimary: true, button: 0 }));
    const blurField = () => {
      field.mode = 'scroll';
      field.dispatchEvent(new CustomEvent('mode', { detail: { mode: 'scroll' } }));
    };
    const activate = (detail: number) => button.dispatchEvent(Object.assign(new Event('click'), { detail }));
    return { field, buttonAttributes, pressPointer, blurField, activate };
  }

  test('keeps input closed if the pointer press blurs the field before click', () => {
    const { field, buttonAttributes, pressPointer, blurField, activate } = pair();
    pressPointer();
    blurField();
    activate(1);
    expect(field.mode).toBe('scroll');
    expect(field.getAttribute('mode')).toBe('scroll');
    expect(buttonAttributes.get('aria-pressed')).toBe('false');
  });

  test('keyboard activation reads the live mode instead of a previous pointer press', () => {
    const { field, buttonAttributes, pressPointer, blurField, activate } = pair();
    pressPointer();
    blurField();
    activate(0);
    expect(field.mode).toBe('input');
    expect(buttonAttributes.get('aria-pressed')).toBe('true');
    activate(0);
    expect(field.mode).toBe('scroll');
    expect(buttonAttributes.get('aria-pressed')).toBe('false');
  });
});
