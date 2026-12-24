import { describe, expect, test } from 'bun:test';
import { DEFAULT_HEADER_SET, HEADER_PLACES, HEADER_SETS, headerAttributes, headerPattern, headerSet } from '../src/server/header-sets';
import { WAVES_SHAPES } from '../src/client/patterns/waves';
import { M3_SCENES } from '../src/client/patterns/m3';
import { SIXTIES } from '../src/client/patterns/sixties';
import { THREE_D } from '../src/client/patterns/3d';

const KINDS = new Set<string>([...WAVES_SHAPES, ...M3_SCENES, ...SIXTIES, ...THREE_D, 'shapes']);
const PATHS = ['/', '/get-started/', '/core/', '/core/layout/scaffold/', '/core/design-tokens/', '/styles/', '/styles/typography/',
  '/styles/shape/corner-radius-scale/', '/styles/themes/', '/components/', '/components/button/', '/addons/', '/addons/accordion/', '/blog/', '/blog/material-3-22-0/'];

describe('header sets', () => {
  test('each set has a name, a known base and an answer for every header: its own fallback or its base\'s', () => {
    for (const set of HEADER_SETS) {
      expect(set.name.length).toBeGreaterThan(0);
      if (set.base) expect(HEADER_SETS.map(other => other.id)).toContain(set.base);
      else expect(set.fallback?.shape).toBeDefined();
    }
    expect(headerSet(DEFAULT_HEADER_SET).id).toBe(DEFAULT_HEADER_SET);
    expect(headerSet('no-such-set').id).toBe(DEFAULT_HEADER_SET);
  });

  test('every pattern a set can draw is a known kind', () => {
    for (const set of HEADER_SETS) for (const path of PATHS) for (const place of HEADER_PLACES)
      expect(KINDS).toContain(headerPattern(set, path, place).shape!);
  });

  test('Layers: Petals at home, Swell for the Styles, Stroke for the Blog, Rings on a stage, Dunes elsewhere', () => {
    const layers = headerSet('layers');
    expect(headerPattern(layers, '/', 'home')).toEqual({ shape: 'petals' });
    expect(headerPattern(layers, '/styles/typography/', 'page')).toEqual({ shape: 'swell' });
    expect(headerPattern(layers, '/blog/', 'overview')).toEqual({ shape: 'stroke' });
    expect(headerPattern(layers, '/blog/material-3-22-0/', 'post')).toEqual({ shape: 'stroke' });
    expect(headerPattern(layers, '/components/button/', 'stage')).toEqual({ shape: 'rings' });
    expect(headerPattern(layers, '/core/', 'overview')).toEqual({ shape: 'dunes' });
  });

  test('Sixties: its own kinds in its look, the most precise path first, Layers where it names none', () => {
    const sixties = headerSet('sixties');
    expect(headerPattern(sixties, '/components/button/', 'stage')).toEqual({ shape: 'boxes', palette: 'pastel', scale: '0.33' });
    expect(headerPattern(sixties, '/styles/', 'overview').shape).toBe('loops');
    expect(headerPattern(sixties, '/styles/typography/', 'page').shape).toBe('brackets');
    expect(headerPattern(sixties, '/core/layout/scaffold/', 'stage').shape).toBe('mesh');
    expect(headerPattern(sixties, '/blog/material-3-22-0/', 'post').shape).toBe('liquid');
    expect(headerPattern(sixties, '/', 'home')).toEqual({ shape: 'petals' });
    expect(headerPattern(sixties, '/addons/accordion/', 'stage')).toEqual({ shape: 'rings' });
  });

  test('M3 Design: a bold kind and colour set for each section, Focus on a stage, Flow elsewhere', () => {
    const m3 = headerSet('m3');
    expect(headerPattern(m3, '/', 'home')).toEqual({ shape: 'meet', colors: 'colorful', palette: 'violet' });
    expect(headerPattern(m3, '/styles/shape/', 'page').shape).toBe('bloom');
    expect(headerPattern(m3, '/components/button/', 'stage').shape).toBe('focus');
    expect(headerPattern(m3, '/core/layout/scaffold/', 'stage').shape).toBe('spine');
    expect(headerPattern(m3, '/get-started/frameworks/', 'feature')).toEqual({ shape: 'flow', colors: 'colorful', palette: 'blue' });
  });

  test("a pattern as its tile's attributes, escaped", () => {
    expect(headerAttributes({ shape: 'boxes', scale: '0.33' })).toBe(' data-shape="boxes" data-scale="0.33"');
    expect(headerAttributes({ shape: '"><b>' })).toBe(' data-shape="&quot;&gt;&lt;b&gt;"');
  });
});
