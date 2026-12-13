import { describe, expect, test } from 'bun:test';
import { componentCode, components, elementConfig, initialComponentState, normalizeComponentState } from '../src/shared/components';
import { frameworkCode } from '../src/shared/frameworks';
import { elementMeta } from '../src/server/elements-meta';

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

  test.each(['medium-flexible', 'large-flexible'])('%s uses native subtitle, alignment and image options', type => {
    const state = normalizeComponentState('app-bar', {
      ...initialComponentState('app-bar'), type, subtitle: 'Summer collection', centerTitle: true, showImage: true,
    });
    expect(state.appBarFlexible).toBe(true);
    expect(components['app-bar'].config(state)).toMatchObject({ type, subtitle: 'Summer collection', titleAlign: 'center' });
    expect(componentCode('app-bar', state)).toContain("document.createElement('img')");
    const html = frameworkCode('html', elementMeta('app-bar')!, elementConfig('app-bar', state), { theme: 'baseline', mode: 'light' });
    expect(html).toContain('headline-align="center"');
    expect(html).toContain('subtitle="Summer collection"');
    expect(html).toMatch(/<img [^>]*slot="image"[^>]*src="\/favicon.svg"/);

    const baseline = normalizeComponentState('app-bar', { ...state, type: 'small' });
    expect(baseline.appBarFlexible).toBe(false);
    expect(elementConfig('app-bar', baseline).image).toBeUndefined();
    expect(components['app-bar'].config(baseline)).not.toHaveProperty('subtitle');
    expect(components['app-bar'].config(baseline)).not.toHaveProperty('titleAlign');
  });
});
