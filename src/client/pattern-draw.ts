// Draws a pattern tile from its data attributes (the patterns: src/server/hero-patterns.ts): the shapes canvas, a 3D
// scene, an M3 Design composition, or else the layers. ?hero-shape=… previews any pattern in the tile's place.
// Returns the drawing's cleanup when it has one (the layers are a still SVG and need none).
import { drawWaves } from './hero-waves';
import { drawShapes } from './blog-shapes';
import { drawScene, THREE_D, type ThreeD } from './hero-3d';
import { drawM3, M3_SCENES } from './hero-m3';

export function drawPattern(tile: HTMLElement): (() => void) | undefined {
  const asked = new URLSearchParams(location.search).get('hero-shape') ?? tile.dataset.shape ?? (tile.dataset.art === 'shapes' ? 'shapes' : '');
  if (asked === 'shapes') return drawShapes(tile);
  if ((THREE_D as readonly string[]).includes(asked)) return drawScene(tile, asked as ThreeD);
  if ((M3_SCENES as readonly string[]).includes(asked)) return drawM3(tile, asked as (typeof M3_SCENES)[number]);
  drawWaves(tile);
  return undefined;
}

const ATTRIBUTES = ['shape', 'layout', 'colors', 'palette', 'roles', 'seed', 'waves', 'depth', 'points', 'amplitude', 'gradient', 'density'];
/** Draws the tile, and draws it again when one of its attributes changes (its playground's code, edited). */
export function livePattern(tile: HTMLElement): () => void {
  let cleanup = drawPattern(tile);
  const observer = new MutationObserver(() => { cleanup?.(); cleanup = drawPattern(tile); });
  observer.observe(tile, { attributes: true, attributeFilter: ATTRIBUTES.map(name => `data-${name}`) });
  return () => { observer.disconnect(); cleanup?.(); };
}
