import { describe, expect, test } from 'bun:test';
import { components, initialComponentState, normalizeComponentState } from '../src/shared/components';

const scenario = (id: string) => {
  const found = components['text-field'].scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing text-field scenario ${id}`);
  return found;
};
const stateFor = (id: string) => normalizeComponentState('text-field', { ...initialComponentState('text-field'), ...scenario(id).options });

describe('text-field scenarios', () => {
  test('each scenario names its own scene and uses declared controls only', () => {
    expect(components['text-field'].scenarios.map(item => item.id)).toEqual([
      'amount', 'password', 'email', 'search', 'message',
    ]);
    const keys = new Set(components['text-field'].controls.map(control => control.key));
    for (const item of components['text-field'].scenarios) {
      expect(item.options.scene).toBe(item.id);
      for (const key of Object.keys(item.options)) expect(keys.has(key)).toBe(true);
    }
    expect(components['text-field'].previewStyles).toEqual(['card', 'button', 'list', 'divider']);
  });

  test('default stays bare while scenarios preserve their text-field configs', () => {
    expect(initialComponentState('text-field').scene).toBe('none');
    expect(components['text-field'].config(stateFor('amount')).prefixText).toBe('$');
    expect(components['text-field'].config(stateFor('password')).type).toBe('password');
    expect(components['text-field'].config(stateFor('email')).error).toBe(true);
    expect(components['text-field'].config(stateFor('search')).value).toBe('Trail');
    expect(components['text-field'].config(stateFor('message')).maxLength).toBe(200);
  });
});
