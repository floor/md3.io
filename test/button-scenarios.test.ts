import { describe, expect, test } from 'bun:test';
import { buttonSceneId } from '../src/client/scenes/button';
import { componentCode, components, initialComponentState, normalizeComponentState } from '../src/shared/components';

const scenario = (id: string) => {
  const found = components.button.scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing button scenario ${id}`);
  return found;
};
const stateFor = (id: string) => normalizeComponentState('button', { ...initialComponentState('button'), ...scenario(id).options });

describe('button scenes', () => {
  test('each scenario keeps its scene, and the default stays the button alone', () => {
    expect(buttonSceneId(initialComponentState('button'))).toBe('none');
    for (const id of ['save', 'download', 'secondary', 'cancel', 'favorite', 'large'] as const) {
      expect(buttonSceneId(stateFor(id))).toBe(id);
      expect(componentCode('button', stateFor(id))).toContain('createButton');
    }
    expect(buttonSceneId({ ...stateFor('favorite'), selected: false })).toBe('favorite');
    expect(buttonSceneId({ ...stateFor('download'), size: 'l' })).toBe('large');
  });
});
