import { describe, expect, test } from 'bun:test';
import { components, initialComponentState, normalizeComponentState } from '../src/shared/components';

const scenario = (id: string) => {
  const found = components.slider.scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing slider scenario ${id}`);
  return found;
};
const stateFor = (id: string) => normalizeComponentState('slider', { ...initialComponentState('slider'), ...scenario(id).options });

describe('slider scenarios', () => {
  test('each scenario names its own scene and uses declared controls only', () => {
    expect(components.slider.scenarios.map(item => item.id)).toEqual([
      'call-volume', 'font-size', 'price-budget', 'living-room-climate',
    ]);
    const keys = new Set(components.slider.controls.map(control => control.key));
    for (const item of components.slider.scenarios) {
      expect(item.options.scene).toBe(item.id);
      for (const key of Object.keys(item.options)) expect(keys.has(key)).toBe(true);
    }
    expect(components.slider.previewStyles).toEqual(['card', 'button', 'icon-button', 'divider']);
  });

  test('default stays bare while scenarios preserve their slider configs', () => {
    expect(initialComponentState('slider').scene).toBe('none');
    expect(components.slider.config(stateFor('call-volume')).value).toBe(40);
    expect(components.slider.config(stateFor('font-size')).ticks).toBe(true);
    expect(components.slider.config(stateFor('price-budget')).range).toBe(true);
    expect(components.slider.config(stateFor('living-room-climate')).size).toBe('XL');
  });
});
