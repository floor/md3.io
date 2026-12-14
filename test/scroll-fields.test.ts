import { describe, expect, test } from 'bun:test';
import { componentCode, initialComponentState } from '../src/shared/components';
import { toggleScrollFieldMode } from '../src/client/catalog/scroll-fields';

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
