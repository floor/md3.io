import { describe, expect, test } from 'bun:test';
import { fabSceneId } from '../src/client/scenes/fab';
import { componentCode, components, initialComponentState, normalizeComponentState } from '../src/shared/components';

const stateFor = (id: string) => {
  const found = components.fab.scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing fab scenario ${id}`);
  return normalizeComponentState('fab', { ...initialComponentState('fab'), ...found.options });
};

describe('fab scenes', () => {
  test('each scenario keeps its scene, and the default stays the button alone', () => {
    expect(fabSceneId(initialComponentState('fab'))).toBe('none');
    for (const id of ['compose', 'create', 'add'] as const) {
      expect(fabSceneId(stateFor(id))).toBe(id);
      expect(componentCode('fab', stateFor(id))).toContain('createFab');
    }
    expect(fabSceneId({ ...stateFor('compose'), position: 'top-left' })).toBe('compose');
  });
});
