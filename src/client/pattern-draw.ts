// Draws a pattern tile from its data attributes (the patterns: src/server/hero-patterns.ts). The server has drawn the
// 2D ones already (pattern-render.ts): they stay as they are. The browser draws a 3D scene (WebGL), a tile the server
// left empty, a tile previewed with ?hero-shape=… (any hero-* setting), and a tile whose attributes change (its
// playground's code, edited). Returns the drawing's cleanup when it has one (only a 3D scene does).
import { drawScene, THREE_D, type ThreeD } from './hero-3d';
import { patternSvg } from './pattern-svg';

const ATTRIBUTES = ['shape', 'layout', 'colors', 'palette', 'roles', 'seed', 'waves', 'depth', 'points', 'amplitude', 'gradient', 'density', 'art'];
const DRAWING = ':scope > .mtrl-pattern__svg, :scope > .mtrl-pattern__waves';

export function drawPattern(tile: HTMLElement, again = false): (() => void) | undefined {
  const query = new URLSearchParams(location.search);
  const previewed = [...query.keys()].some(key => key.startsWith('hero-'));
  const read = (name: string) => query.get(`hero-${name}`) ?? tile.dataset[name];
  const shape = read('shape') ?? '';
  if ((THREE_D as readonly string[]).includes(shape)) { tile.querySelector(DRAWING)?.remove(); return drawScene(tile, shape as ThreeD); }
  if (tile.querySelector(DRAWING) && !previewed && !again) return undefined;
  const { width, height } = tile.getBoundingClientRect();
  const svg = patternSvg(read, Math.round(width) || 468, Math.round(height) || 360);
  tile.querySelector(DRAWING)?.remove();
  if (svg) tile.insertAdjacentHTML('afterbegin', svg);
  return undefined;
}

/** Draws the tile, and draws it again when one of its attributes changes (its playground's code, edited). */
export function livePattern(tile: HTMLElement): () => void {
  let cleanup = drawPattern(tile);
  const observer = new MutationObserver(() => { cleanup?.(); cleanup = drawPattern(tile, true); });
  observer.observe(tile, { attributes: true, attributeFilter: ATTRIBUTES.map(name => `data-${name}`) });
  return () => { observer.disconnect(); cleanup?.(); };
}
