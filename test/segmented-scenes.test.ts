import { describe, expect, test } from 'bun:test';
import { segmentedSceneId } from '../src/client/scenes/segmented';
import { componentCode, components, initialComponentState, normalizeComponentState } from '../src/shared/components';

const stateFor = (id: string) => {
  const found = components['segmented-button'].scenarios.find(item => item.id === id);
  if (!found) throw new Error(`missing segmented button scenario ${id}`);
  return normalizeComponentState('segmented-button', { ...initialComponentState('segmented-button'), ...found.options });
};

describe('segmented button scenes', () => {
  test('each scenario keeps its scene, and the default stays the control alone', () => {
    expect(segmentedSceneId(initialComponentState('segmented-button'))).toBe('none');
    for (const id of ['places', 'beverage-size', 'price-filter'] as const) {
      expect(segmentedSceneId(stateFor(id))).toBe(id);
      expect(componentCode('segmented-button', stateFor(id))).toContain('createSegmentedButton');
    }
  });
});
