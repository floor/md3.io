import { describe, expect, test } from 'bun:test';
import { componentCode, initialComponentState } from '../src/shared/components';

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
});
