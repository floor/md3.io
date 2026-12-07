import { describe, expect, test } from 'bun:test';
import { components, initialComponentState, normalizeComponentState } from '../src/shared/components';

const scenario = (id: string) => {
  const found = components['app-bar'].scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing app-bar scenario ${id}`);
  return found;
};
const stateFor = (id: string) => normalizeComponentState('app-bar', { ...initialComponentState('app-bar'), ...scenario(id).options });

describe('app-bar scenarios', () => {
  test('each scenario selects a named context and loads scene preview styles', () => {
    expect(components['app-bar'].scenarios.map(item => item.id)).toEqual([
      'trail-guide', 'article-review', 'media-attachment', 'article-reader',
    ]);
    const keys = new Set(components['app-bar'].controls.map(control => control.key));
    for (const item of components['app-bar'].scenarios) {
      expect(item.options.context).toBe(item.id);
      for (const key of Object.keys(item.options)) expect(keys.has(key)).toBe(true);
    }
    expect(components['app-bar'].previewStyles).toEqual(['button', 'card', 'list', 'divider']);
  });

  test('default stays bare while scenarios keep their bar configs', () => {
    expect(initialComponentState('app-bar').context).toBe('default');
    expect(components['app-bar'].config(stateFor('trail-guide')).type).toBe('large');
    expect(components['app-bar'].config(stateFor('article-review')).type).toBe('medium');
    expect(components['app-bar'].config(stateFor('media-attachment')).type).toBe('small');
    expect(components['app-bar'].config(stateFor('article-reader')).type).toBe('small');
  });
});
