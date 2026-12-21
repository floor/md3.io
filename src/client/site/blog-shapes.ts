// The Blog's art tile (the owner, 2026-12-19: "another canvas visual effect, not the waves"): Material 3
// Expressive shapes, material's own (material/core/shapes), scattered over the tile in the theme's colours. Still
// (the owner: motion beside the text disturbs the reading). A post's own art stands over them.
import { materialShape, type MaterialShapeName } from 'material/core/shapes';
import { patternScale, source } from './hero-waves';
import { SvgPen, zoomPen, type Pen } from '../styles/svg-pen';
import { watchTheme } from '../theme/theme-watch';

const NAMES: MaterialShapeName[] = ['cookie9Sided', 'flower', 'clover4Leaf', 'pill', 'softBurst', 'sunny', 'gem', 'cookie4Sided', 'puffy', 'arch', 'clover8Leaf', 'heart', 'pentagon', 'oval'];
const ROLES = ['primary', 'secondary', 'tertiary', 'primary-container', 'secondary-container', 'tertiary-container', 'inverse-primary'];

/** Traces a shape's outline in the unit square, centred on (0, 0): the pen's transform places and sizes it. */
export function traceShape(pen: Pen, name: MaterialShapeName): void {
  const cubics = materialShape(name).cubics;
  pen.beginPath();
  pen.moveTo(cubics[0]![0] - 0.5, cubics[0]![1] - 0.5);
  for (const c of cubics) pen.bezierCurveTo(c[2] - 0.5, c[3] - 0.5, c[4] - 0.5, c[5] - 0.5, c[6] - 0.5, c[7] - 0.5);
  pen.closePath();
}

interface Piece { name: MaterialShapeName; x: number; y: number; size: number; angle: number; role: string }

/** The shapes pattern's layouts, by data-layout (or ?hero-layout=): scattered (the default), tiles or orbit. */
export const SHAPE_LAYOUTS = ['scattered', 'tiles', 'orbit'] as const;
export type ShapeLayout = (typeof SHAPE_LAYOUTS)[number];
let roles: readonly string[] = ROLES;
const role = () => roles[Math.floor(random() * roles.length)]!;
const shuffled = () => [...NAMES].sort(() => random() - 0.5);

/** scattered: pieces on a jittered grid, of mixed sizes and turns. tiles: a tidy grid, one size, upright, the
 *  colours alternating. orbit: one large shape, smaller ones around it on two rings. The same drawing on every visit, seeded by the layout's name; data-seed picks another. */
function layout(pattern: ShapeLayout, width: number, height: number, density = 1): Piece[] {
  const names = shuffled();
  const pieces: Piece[] = [];
  if (pattern === 'orbit') {
    const cx = width / 2, cy = height / 2, base = Math.min(width, height);
    pieces.push({ name: names[0]!, x: cx, y: cy, size: base * 0.5, angle: 0, role: roles[0]! });
    for (const [ring, many, size] of [[0.4, 8, 0.17], [0.7, 12, 0.13]] as const) {
      const count = Math.round(many * density);
      const turn = random() * Math.PI * 2;
      for (let index = 0; index < count; index++) {
        const a = turn + (index / count) * Math.PI * 2;
        pieces.push({ name: names[(pieces.length) % names.length]!, x: cx + Math.cos(a) * base * ring * (width / base > 1.3 ? 1.5 : 1), y: cy + Math.sin(a) * base * ring, size: base * size, angle: 0, role: role() });
      }
    }
    return pieces;
  }
  const cell = (pattern === 'tiles' ? Math.max(72, Math.min(width, height) / 4) : Math.max(96, Math.min(width, height) / 3)) / density;
  const columns = Math.max(2, Math.round(width / cell)), rows = Math.max(2, Math.round(height / cell));
  const w = width / columns, h = height / rows;
  const tones = ['primary-container', 'secondary-container', 'tertiary-container', 'primary', 'tertiary'];
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    if (pattern === 'tiles') {
      pieces.push({ name: names[(row * 3 + column) % names.length]!, x: (column + 0.5) * w, y: (row + 0.5) * h, size: Math.min(w, h) * 0.78, angle: 0, role: roles === ROLES ? tones[(row + column) % tones.length]! : roles[(row + column) % roles.length]! });
      continue;
    }
    pieces.push({
      name: names[pieces.length % names.length]!,
      x: (column + 0.5) * w + (random() - 0.5) * w * 0.35,
      y: (row + 0.5) * h + (random() - 0.5) * h * 0.35,
      size: Math.min(w, h) * (0.55 + random() * 0.6), angle: random() * Math.PI * 2, role: role(),
    });
  }
  return pieces;
}

// Seeded per drawing (shapesSvg and drawShapes set it): the same drawing on every visit (the owner, 2026-12-19).
let random: () => number = Math.random;

/** A tile's layout, roles, density and seed, from its attributes. */
function settings(read: (name: string) => string | undefined) {
  const asked = read('layout') ?? '';
  const pattern: ShapeLayout = (SHAPE_LAYOUTS as readonly string[]).includes(asked) ? asked as ShapeLayout : 'scattered';
  return {
    pattern,
    roles: read('roles')?.split(',').map(role => role.trim()).filter(Boolean) ?? ROLES,
    density: Math.min(4, Math.max(0.2, Number(read('density')) || 1)),
    seed: read('seed') ?? `shapes-${pattern}`,
    zoom: patternScale(read('scale')),
  };
}

/** The pieces on one pen: the field, then each shape in its role's colour. */
function paintPieces(pen: Pen, pieces: readonly Piece[], width: number, height: number, background: string, colour: (role: string) => string) {
  pen.fillStyle = background;
  pen.fillRect(0, 0, width, height);
  for (const piece of pieces) {
    pen.save();
    pen.translate(piece.x, piece.y);
    pen.rotate(piece.angle);
    pen.scale(piece.size, piece.size);
    pen.fillStyle = colour(piece.role);
    traceShape(pen, piece.name);
    pen.fill();
    pen.restore();
  }
}

/**
 * The shapes pattern as an SVG, for a tile about width × height pixels: the server's drawing of a page's header tile
 * (src/server/pattern-render.ts). The colours are the theme's roles as CSS variables.
 */
export function shapesSvg(read: (name: string) => string | undefined, width: number, height: number): string {
  const { pattern, roles: asked, density, seed, zoom } = settings(read);
  random = source(seed);
  roles = asked;
  const pen = new SvgPen(width, height);
  zoomPen(pen, width, height, zoom);
  paintPieces(pen, layout(pattern, width, height, density), width, height, 'var(--mtrl-sys-color-surface-container)', role => `var(--mtrl-sys-color-${role}, #888)`);
  return pen.svg();
}

/** Draws the shapes on a canvas in the tile, under whatever it holds: the browser's way, a bitmap. Returns a cleanup. */
export function drawShapes(tile: HTMLElement, read: (name: string) => string | undefined): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'blog-shapes';
  canvas.setAttribute('aria-hidden', 'true');
  tile.prepend(canvas);
  const context = canvas.getContext('2d');
  if (!context) return () => canvas.remove();
  const { pattern, roles: asked, density, seed, zoom } = settings(read);
  let pieces: Piece[] = [], colours = new Map<string, string>(), background = '';
  const readColours = () => {
    const style = getComputedStyle(tile);
    background = style.getPropertyValue('--mtrl-sys-color-surface-container').trim() || style.backgroundColor;
    colours = new Map([...new Set([...ROLES, ...asked])].map(role => [role, style.getPropertyValue(`--mtrl-sys-color-${role}`).trim() || '#888']));
  };
  let size = { width: 0, height: 0 };
  const paint = () => {
    const { width, height } = size;
    if (!width || !height) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    // The layout is made once, at the first size: a resize or a theme change draws the same picture.
    if (!pieces.length) { random = source(seed); roles = asked; pieces = layout(pattern, width, height, density); }
    zoomPen(context as unknown as Pen, width, height, zoom);
    paintPieces(context as unknown as Pen, pieces, width, height, background, role => colours.get(role) ?? '#888');
  };
  // The size from the observer, measured in the browser's own layout pass: reading it here forces no layout.
  const resize = new ResizeObserver(([entry]) => {
    if (!entry) return;
    size = { width: entry.contentRect.width, height: entry.contentRect.height };
    if (!colours.size) readColours();
    paint();
  });
  resize.observe(tile);
  const unwatch = watchTheme(tile, () => { readColours(); paint(); });
  return () => { resize.disconnect(); unwatch(); canvas.remove(); };
}
