import { describe, expect, test } from 'bun:test';
import { attributesFromState, defaultSeed, stateFromAttributes, type PlaygroundGroup } from '../src/shared/pattern-state';

const groups: PlaygroundGroup[] = [
  { slug: 'abstract', title: '3D Abstract', kinds: [{ id: 'veils', title: 'Veils', base: { shape: 'veils' } }],
    presets: [{ name: 'Containers', attributes: {} }, { name: 'Colorful, orange', attributes: { colors: 'colorful', palette: 'orange' } }] },
  { slug: 'shapes', title: 'M3 shapes', kinds: [{ id: 'scattered', title: 'Scattered', base: { shape: 'shapes' } }, { id: 'tiles', title: 'Tiles', base: { shape: 'shapes', layout: 'tiles' } }],
    presets: [{ name: 'Default', attributes: {} }] },
  { slug: 'layers', title: 'Layers', kinds: [{ id: 'dunes', title: 'Dunes', base: { shape: 'dunes' } }],
    presets: [{ name: 'Default', attributes: {} }, { name: 'Primary', attributes: { roles: 'primary,primary-container,inverse-primary', depth: '2' } }] },
];

describe('the pattern playground', () => {
  test('a tile\'s attributes come back as they went in, defaults left out', () => {
    for (const attributes of [
      { shape: 'veils', colors: 'colorful', palette: 'orange' },
      { shape: 'shapes', layout: 'tiles', density: '1.4' },
      { shape: 'dunes', waves: '4', points: '3-5', amplitude: '16-32' },
      { shape: 'dunes', roles: 'primary,primary-container,inverse-primary', depth: '2', seed: 'mine' },
    ]) expect(attributesFromState(groups, stateFromAttributes(groups, attributes))).toEqual(attributes);
  });
  test('the seed is the kind\'s name unless the tile names another', () => {
    expect(defaultSeed({ shape: 'veils' })).toBe('veils');
    expect(defaultSeed({ shape: 'shapes', layout: 'tiles' })).toBe('shapes-tiles');
    expect(stateFromAttributes(groups, { shape: 'veils' }).seed).toBe('veils');
    expect(attributesFromState(groups, { ...stateFromAttributes(groups, { shape: 'veils' }), seed: 'veils' })).toEqual({ shape: 'veils' });
  });
  test('an unknown shape opens the first kind', () => {
    expect(stateFromAttributes(groups, { shape: 'nope' })).toMatchObject({ group: 'abstract', kind: 'veils' });
  });
});
