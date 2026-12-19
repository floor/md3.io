// Draws a pattern tile from its data attributes (the patterns: src/server/hero-patterns.ts). A page's header tile comes
// drawn by the server (an SVG, pattern-render.ts): it stays as it is. The browser draws every other tile, a gallery's
// 145 included: M3 Design and M3 shapes on a canvas (a bitmap, quick however many), Layers as an SVG, 3D with WebGL;
// and it draws again a tile previewed with ?hero-shape=… (any hero-* setting) or whose attributes change (its
// playground's code, edited). Returns the drawing's cleanup when it has one.
import { drawShapes } from './blog-shapes';
import { drawScene, THREE_D, type ThreeD } from './hero-3d';
import { drawM3, M3_SCENES } from './hero-m3';
import { wavesMarkup, wavesOptionsFrom } from './hero-waves';

const ATTRIBUTES = ['shape', 'layout', 'colors', 'palette', 'roles', 'seed', 'waves', 'depth', 'points', 'amplitude', 'gradient', 'density', 'art'];
const DRAWING = ':scope > .mtrl-pattern__svg, :scope > .mtrl-pattern__waves';

export function drawPattern(tile: HTMLElement, again = false): (() => void) | undefined {
  const query = new URLSearchParams(location.search);
  const previewed = [...query.keys()].some(key => key.startsWith('hero-'));
  const read = (name: string) => query.get(`hero-${name}`) ?? tile.dataset[name];
  const shape = read('shape') ?? '';
  if ((THREE_D as readonly string[]).includes(shape)) { tile.querySelector(DRAWING)?.remove(); return drawScene(tile, shape as ThreeD); }
  if (tile.querySelector(DRAWING) && !previewed && !again) return undefined;
  tile.querySelector(DRAWING)?.remove();
  if (shape === 'shapes' || (!shape && read('art') === 'shapes')) return drawShapes(tile, read);
  if ((M3_SCENES as readonly string[]).includes(shape)) return drawM3(tile, read);
  tile.insertAdjacentHTML('afterbegin', wavesMarkup(wavesOptionsFrom(read)));
  return undefined;
}

/** Draws the tile, and draws it again when one of its attributes changes (its playground's code, edited). */
export function livePattern(tile: HTMLElement): () => void {
  let cleanup = drawPattern(tile);
  const observer = new MutationObserver(() => { cleanup?.(); cleanup = drawPattern(tile, true); });
  observer.observe(tile, { attributes: true, attributeFilter: ATTRIBUTES.map(name => `data-${name}`) });
  return () => { observer.disconnect(); cleanup?.(); };
}
