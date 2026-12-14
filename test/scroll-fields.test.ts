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
});
