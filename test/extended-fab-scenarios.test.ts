import { describe, expect, test } from 'bun:test';
import { componentCode, components, elementConfig, initialComponentState, normalizeComponentState } from '../src/shared/components';
import { frameworkCode } from '../src/shared/frameworks';
import { elementMeta } from '../src/server/elements-meta';
import { symbols } from '../src/shared/icons';

const scenario = (id: string) => {
  const found = components['extended-fab'].scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing extended fab scenario ${id}`);
  return found;
};
const stateFor = (id: string) => normalizeComponentState('extended-fab', { ...initialComponentState('extended-fab'), ...scenario(id).options });

describe('extended fab scenarios', () => {
  test('keeps the existing jobs and uses only declared controls', () => {
    expect(components['extended-fab'].scenarios.map(item => item.id)).toEqual([
      'baseline', 'compose', 'check-out', 'publish', 'new-task', 'find-flights', 'save-draft', 'add-to-basket',
    ]);
    expect(scenario('compose').options).toEqual({ text: 'Compose', icon: 'edit', variant: 'tertiary-container' });
    expect(scenario('check-out').options).toEqual({ text: 'Check out', icon: 'shoppingCart', variant: 'tertiary-container', position: 'center' });
    expect(scenario('publish').options).toEqual({ text: 'Publish', icon: 'arrowUpward' });
    expect(scenario('new-task').options).toEqual({ text: 'New task', icon: 'add' });
    expect(scenario('find-flights').options).toEqual({ text: 'Find flights', icon: 'flight', variant: 'primary', position: 'center' });
    expect(scenario('save-draft').options).toEqual({ text: 'Save draft', icon: 'none' });
    const keys = new Set(components['extended-fab'].controls.map(control => control.key));
    for (const item of components['extended-fab'].scenarios) {
      expect(item.source).toBe(`https://m3.material.io/components/extended-fab/${item.id === 'baseline' ? 'specs' : 'guidelines'}`);
      for (const key of Object.keys(item.options)) expect(keys.has(key)).toBe(true);
    }
  });

  test('Baseline Create uses the native size in factory and element code', () => {
    const state = stateFor('baseline');
    expect(components['extended-fab'].config(state)).toMatchObject({
      text: 'Create', icon: symbols.add, size: 'baseline', variant: 'primary-container',
    });
    expect(componentCode('extended-fab', state)).toContain('size: "baseline"');
    const html = frameworkCode('html', elementMeta('extended-fab')!, elementConfig('extended-fab', state), { theme: 'baseline', mode: 'light' });
    expect(html).toMatch(/<m-extended-fab [^>]+size="baseline"/);
  });

  test('add to basket is the dark primary pill on the trailing corner, at the small size', () => {
    expect(scenario('add-to-basket').name).toBe('Add to basket');
    expect(scenario('add-to-basket').description).toBe('A record is ready to buy. Add to basket sits on the trailing corner, in the darker primary colour, with a cart.');
    expect(scenario('add-to-basket').options.scene).toBe('product');
    expect(components['extended-fab'].previewStyles).toEqual(['card', 'chips']);
    expect(scenario('add-to-basket').options.size).toBeUndefined();
    expect(scenario('add-to-basket').options.width).toBeUndefined();
    expect(scenario('add-to-basket').options.iconPosition).toBeUndefined();
    const config = components['extended-fab'].config(stateFor('add-to-basket'));
    expect(config.text).toBe('Add to basket');
    expect(config.icon).toBe(symbols.shoppingCart);
    expect(config.variant).toBe('primary');
    expect(config.position).toBe('bottom-right');
    expect(config.size).toBe('small');
    expect(config.width).toBe('fixed');
    expect(config.iconPosition).toBe('start');
    expect(components['extended-fab'].config(stateFor('check-out')).position).toBeUndefined();
  });
});
