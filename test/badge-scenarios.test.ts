import { describe, expect, test } from 'bun:test';
import { components, initialComponentState, normalizeComponentState } from '../src/shared/components';

const scenario = (id: string) => {
  const found = components.badge.scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing badge scenario ${id}`);
  return found;
};
const stateFor = (id: string) => normalizeComponentState('badge', { ...initialComponentState('badge'), ...scenario(id).options });

describe('badge scenarios', () => {
  test('each of the three named scenes uses playground controls', () => {
    expect(components.badge.scenarios.map(item => item.name)).toEqual(['Packed inbox', 'Ten unread', 'New notification']);
    const keys = new Set(components.badge.controls.map(control => control.key));
    for (const item of components.badge.scenarios) {
      expect(item.source).toBe('https://m3.material.io/components/badges/guidelines');
      for (const key of Object.keys(item.options)) expect(keys.has(key)).toBe(true);
    }
  });

  test('packed inbox sets a count past the 999 maximum', () => {
    const state = stateFor('packed-inbox');
    expect(state.scene).toBe('mail');
    expect(state.badgeHasTarget).toBe(true);
    expect(state.hasLabel).toBe(true);
    const config = components.badge.config(state);
    expect(config.variant).toBe('large');
    expect(config.label).toBe('1250');
    expect(config.max).toBe(999);
    expect(config.color).toBe('error');
    expect(config.position).toBe('top-right');
    expect(config.visible).toBe(true);
  });

  test('ten unread is a count the badge can still show', () => {
    const state = stateFor('ten-unread');
    expect(state.scene).toBe('chat');
    expect(state.badgeHasTarget).toBe(false);
    const config = components.badge.config(state);
    expect(config.variant).toBe('large');
    expect(config.label).toBe('10');
    expect(scenario('ten-unread').options.max).toBeUndefined();
    expect(config.max).toBe(99);
    expect(config.color).toBe('error');
    expect(config.visible).toBe(true);
  });

  test('the app bar dot has an accessible label and no visible label control', () => {
    const state = stateFor('new-mail');
    expect(state.scene).toBe('notifications');
    expect(state.variant).toBe('small');
    expect(state.hasLabel).toBe(false);
    const config = components.badge.config(state);
    expect(config.variant).toBe('small');
    expect(config.label).toBe('New notification');
    expect(config.color).toBe('error');
    expect(config.position).toBe('top-right');
    expect(config.visible).toBe(true);
  });
});
