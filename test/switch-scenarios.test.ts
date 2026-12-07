import { describe, expect, test } from 'bun:test';
import { components, initialComponentState, normalizeComponentState } from '../src/shared/components';

const scenario = (id: string) => {
  const found = components.switch.scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing switch scenario ${id}`);
  return found;
};
const stateFor = (id: string) => normalizeComponentState('switch', { ...initialComponentState('switch'), ...scenario(id).options });

describe('switch scenarios', () => {
  test('each scenario names its own scene and uses declared controls only', () => {
    expect(components.switch.scenarios.map(item => item.id)).toEqual([
      'play-over-notifications', 'camera-access', 'show-password', 'airplane-mode',
    ]);
    const keys = new Set(components.switch.controls.map(control => control.key));
    for (const item of components.switch.scenarios) {
      expect(item.options.scene).toBe(item.id);
      for (const key of Object.keys(item.options)) expect(keys.has(key)).toBe(true);
    }
    expect(components.switch.previewStyles).toEqual(['card', 'list', 'divider', 'text-field', 'button']);
  });

  test('default stays bare while scenarios preserve their switch configs', () => {
    expect(initialComponentState('switch').scene).toBe('none');
    expect(components.switch.config(stateFor('play-over-notifications')).checked).toBe(true);
    expect(components.switch.config(stateFor('camera-access')).unselectedIcon).toBeDefined();
    expect(components.switch.config(stateFor('show-password')).checked).toBe(false);
    expect(components.switch.config(stateFor('airplane-mode')).checked).toBe(true);
  });
});
