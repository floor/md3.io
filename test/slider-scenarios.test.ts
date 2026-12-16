import { describe, expect, test } from 'bun:test';
import { componentCode, components, elementConfig, initialComponentState, normalizeComponentState } from '../src/shared/components';

const scenario = (id: string) => {
  const found = components.slider.scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing slider scenario ${id}`);
  return found;
};
const stateFor = (id: string) => normalizeComponentState('slider', { ...initialComponentState('slider'), ...scenario(id).options });

describe('slider scenarios', () => {
  test('each scenario uses declared controls and names its scene when it has one', () => {
    expect(components.slider.scenarios.map(item => item.id)).toEqual([
      'baseline-volume', 'call-volume', 'font-size', 'price-budget', 'living-room-climate',
    ]);
    const keys = new Set(components.slider.controls.map(control => control.key));
    for (const item of components.slider.scenarios) {
      if (item.options.scene) expect(item.options.scene).toBe(item.id);
      for (const key of Object.keys(item.options)) expect(keys.has(key)).toBe(true);
    }
    expect(components.slider.previewStyles).toEqual(['card', 'button', 'icon-button', 'divider']);
  });

  test('default stays bare while scenarios preserve their slider configs', () => {
    expect(initialComponentState('slider').scene).toBe('none');
    expect(components.slider.config(initialComponentState('slider'))).toMatchObject({ variant: 'expressive' });
    expect(components.slider.config(stateFor('call-volume')).value).toBe(40);
    expect(components.slider.config(stateFor('font-size')).ticks).toBe(true);
    expect(components.slider.config(stateFor('price-budget')).range).toBe(true);
    expect(components.slider.config(stateFor('living-room-climate')).size).toBe('XL');
  });

  test('Baseline volume uses the library variant independently of the slider configuration', () => {
    const state = stateFor('baseline-volume');
    const config = { variant: 'baseline', label: 'Volume', min: 0, max: 100, value: 40, step: 10, ticks: true, showValue: true };
    expect(state).toMatchObject({ scene: 'none', variant: 'baseline', configuration: 'standard', sliderExpressive: false });
    expect(components.slider.config(state)).toMatchObject(config);
    expect(components.slider.config(state)).not.toHaveProperty('size');
    expect(componentCode('slider', state)).toContain('variant: "baseline"');
    expect(elementConfig('slider', state)).toMatchObject({ ...config, ariaLabel: 'Volume' });

    const range = normalizeComponentState('slider', { ...state, configuration: 'range', size: 'M', insetIcon: true });
    expect(components.slider.config(range)).toMatchObject({ variant: 'baseline', range: true, secondValue: 80 });
    expect(components.slider.config(range)).not.toHaveProperty('insetIcon');
  });
});
