// Draws a pattern tile from its data attributes (the patterns: src/server/hero-patterns.ts). A page's header tile comes
// drawn by the server (an SVG, pattern-render.ts): it stays as it is. The browser draws every other tile, a gallery's
// 145 included: M3 Design, Sixties and M3 shapes on a canvas (a bitmap, quick however many), Layers as an SVG, 3D with WebGL;
// and it draws again a tile previewed with ?hero-shape=… (any hero-* setting) or whose attributes change (its
// playground's code, edited). Returns the drawing's cleanup when it has one.
import { drawShapes } from '../site/blog-shapes';
import { drawScene, THREE_D, type ThreeD } from '../site/hero-3d';
import { drawM3, M3_SCENES } from '../site/hero-m3';
import { drawSixties, SIXTIES } from '../site/sixties';
import { wavesMarkup, wavesOptionsFrom } from '../site/hero-waves';

const ATTRIBUTES = ['shape', 'layout', 'colors', 'palette', 'roles', 'seed', 'waves', 'depth', 'points', 'amplitude', 'gradient', 'density', 'scale', 'art'];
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
  if ((SIXTIES as readonly string[]).includes(shape)) return drawSixties(tile, read);
  tile.insertAdjacentHTML('afterbegin', wavesMarkup(wavesOptionsFrom(read)));
  return undefined;
}

/**
 * Draws the tile once it comes near the view (a gallery has 145: drawing them all at once, each forcing a layout of
 * the page, took seconds), and draws it again when one of its attributes changes (its playground's code, edited).
 * The observer's first report comes from the browser's own layout pass: nothing here forces one.
 */
export function livePattern(tile: HTMLElement): () => void {
  let cleanup: (() => void) | undefined;
  let drawn = false;
  const draw = (again: boolean) => { cleanup?.(); cleanup = drawPattern(tile, again); drawn = true; };
  const near = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    near.disconnect();
    draw(false);
  }, { rootMargin: '100% 0px' });
  near.observe(tile);
  const observer = new MutationObserver(() => { if (drawn) draw(true); });
  observer.observe(tile, { attributes: true, attributeFilter: ATTRIBUTES.map(name => `data-${name}`) });
  return () => { near.disconnect(); observer.disconnect(); cleanup?.(); };
}
