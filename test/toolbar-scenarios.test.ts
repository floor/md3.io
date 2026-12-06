import { describe, expect, test } from 'bun:test';
import { components, initialComponentState, normalizeComponentState } from '../src/shared/components';

const scenario = (id: string) => {
  const found = components.toolbar.scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing toolbar scenario ${id}`);
  return found;
};
const stateFor = (id: string) => normalizeComponentState('toolbar', { ...initialComponentState('toolbar'), ...scenario(id).options });

describe('toolbar scenarios', () => {
  test('each scenario selects a named action set and loads scene preview styles', () => {
    expect(components.toolbar.scenarios.map(item => item.id)).toEqual([
      'video-call', 'text-formatting', 'browser', 'document-editing', 'step-navigation', 'email-actions',
    ]);
    const keys = new Set(components.toolbar.controls.map(control => control.key));
    for (const item of components.toolbar.scenarios) {
      expect(item.options.actions).toBe(item.id);
      for (const key of Object.keys(item.options)) expect(keys.has(key)).toBe(true);
    }
    expect(components.toolbar.previewStyles).toEqual(['card', 'list', 'divider']);
  });

  test('default stays bare while scenarios preserve their toolbar configs', () => {
    expect(initialComponentState('toolbar').actions).toBe('default');
    expect(components.toolbar.config(stateFor('video-call')).variant).toBe('floating');
    expect(components.toolbar.config(stateFor('text-formatting')).color).toBe('vibrant');
    expect(components.toolbar.config(stateFor('document-editing')).orientation).toBe('vertical');
    expect(components.toolbar.config(stateFor('step-navigation')).variant).toBe('docked');
    expect(components.toolbar.config(stateFor('email-actions')).color).toBe('vibrant');
  });
});
