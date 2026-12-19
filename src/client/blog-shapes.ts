// The Blog's art tile (the owner, 2026-12-19: "another canvas visual effect, not the waves"): Material 3
// Expressive shapes, material's own (material/core/shapes), scattered over the tile in the theme's colours. Still
// (the owner: motion beside the text disturbs the reading). A post's own art stands over them.
import { materialShape, type MaterialShapeName } from 'material/core/shapes';
import { source } from './hero-waves';
import { SvgPen, type Pen } from './svg-pen';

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

// Seeded per drawing (shapesSvg sets it): the same drawing on every visit (the owner, 2026-12-19).
let random: () => number = Math.random;

/**
 * The shapes pattern as an SVG, for a tile about width × height pixels (the server's guess, or the tile's size in
 * the browser): its attributes read through `read` (data-layout, data-roles, data-density, data-seed). The colours
 * are the theme's roles as CSS variables, so the drawing follows the theme and the mode with no script.
 */
export function shapesSvg(read: (name: string) => string | undefined, width: number, height: number): string {
  const asked = read('layout') ?? '';
  const pattern: ShapeLayout = (SHAPE_LAYOUTS as readonly string[]).includes(asked) ? asked as ShapeLayout : 'scattered';
  random = source(read('seed') ?? `shapes-${pattern}`);
  roles = read('roles')?.split(',').map(role => role.trim()).filter(Boolean) ?? ROLES;
  const density = Math.min(4, Math.max(0.2, Number(read('density')) || 1));
  const pieces = layout(pattern, width, height, density);
  const pen = new SvgPen(width, height);
  pen.fillStyle = 'var(--mtrl-sys-color-surface-container)';
  pen.fillRect(0, 0, width, height);
  for (const piece of pieces) {
    pen.save();
    pen.translate(piece.x, piece.y);
    pen.rotate(piece.angle);
    pen.scale(piece.size, piece.size);
    pen.fillStyle = `var(--mtrl-sys-color-${piece.role}, #888)`;
    traceShape(pen, piece.name);
    pen.fill();
    pen.restore();
  }
  return pen.svg();
}
