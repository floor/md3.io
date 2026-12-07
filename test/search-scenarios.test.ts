import { describe, expect, test } from 'bun:test';
import { components, initialComponentState, normalizeComponentState } from '../src/shared/components';

const scenario = (id: string) => {
  const found = components.search.scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing search scenario ${id}`);
  return found;
};
const stateFor = (id: string) => normalizeComponentState('search', { ...initialComponentState('search'), ...scenario(id).options });

describe('search scenarios', () => {
  test('messages selects the named search set and loads scene preview styles', () => {
    expect(components.search.scenarios.map(item => item.id)).toEqual(['messages']);
    const keys = new Set(components.search.controls.map(control => control.key));
    for (const item of components.search.scenarios) {
      expect(item.options.searchSet).toBe(item.id);
      for (const key of Object.keys(item.options)) expect(keys.has(key)).toBe(true);
    }
    expect(components.search.previewStyles).toEqual(['card', 'list', 'divider']);
  });

  test('default stays bare while messages keeps its placeholder and voice icon', () => {
    expect(initialComponentState('search').searchSet).toBe('default');
    const config = components.search.config(stateFor('messages'));
    expect(config.placeholder).toBe('Search your messages');
    expect(config.trailingItems?.[0]?.id).toBe('mic');
  });
});
