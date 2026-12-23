// A pattern drawn as an SVG, from its attributes: the Layers, M3 Design, Sixties and M3 shapes families, the same code on the
// server (src/server/pattern-render.ts draws every tile of a page into its markup) and in the browser (a tile whose
// attributes change, pattern-draw.ts). The 3D families need WebGL: they are drawn in the browser only (null here).
import { m3Svg, M3_SCENES } from '../site/hero-m3';
import { shapesSvg } from '../site/blog-shapes';
import { wavesMarkup, wavesOptionsFrom } from '../site/hero-waves';
import { THREE_D } from '../site/hero-3d';
import { sixtiesSvg, SIXTIES } from '../site/sixties';

/** The drawing for a tile about width × height pixels, or null for a 3D one. */
export function patternSvg(read: (name: string) => string | undefined, width: number, height: number): string | null {
  const shape = read('shape') ?? (read('art') === 'shapes' ? 'shapes' : '');
  if ((THREE_D as readonly string[]).includes(shape)) return null;
  if (shape === 'shapes') return shapesSvg(read, width, height);
  if ((M3_SCENES as readonly string[]).includes(shape)) return m3Svg(read, width, height);
  if ((SIXTIES as readonly string[]).includes(shape)) return sixtiesSvg(read, width, height);
  return wavesMarkup(wavesOptionsFrom(read));
}
