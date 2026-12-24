// The Sixties group of patterns (the owner, 2026-12-23: "a new set of patterns from the 60's", to use on md3.io): our
// own patterns in the manner of the sixties and seventies, drawn close to the owner's references from geometry, not
// traced. The same Pen as the M3 Design group (m3.ts): the server draws a page's header as an SVG, there at first
// paint, and the browser draws a gallery's tiles on canvases. Still, and the same drawing on every visit: the random
// choices are seeded by the kind's name; data-seed picks another.
//
// Most kinds repeat (the owner: "the patterns that can be repeated should be repeatable"): they draw one tile that
// wraps at its edges, and the drawing repeats it, as an SVG <pattern> on the server and a canvas pattern in the
// browser, so they are seamless at any size and light to send. Four are one drawing each: Liquid, Rainbow, and the
// free-flowing bands they are made of do not repeat.
//   data-shape="loops"      repeats: rings in columns, each ring's right half running down and its left half up
//              "lava"       repeats: columns of beads, each out of step with the next, an even gap between
//              "liquid"     one drawing: bands of colour flowing and curling across the tile
//              "clover"     repeats: four-petal flowers, each petal sharp at two hearts and round at two stars
//              "halfmoons"  repeats: square cells, each holding two half-discs turned one of four ways
//              "rainbow"    one drawing: one band of stripes sweeping across the field, narrowing as it goes
//              "mesh"       repeats: a softly warped grid, a four-point star at about half its crossings
//              "peel"       repeats: overlapping circles: light lenses between coloured four-point stars
//              "stars"      repeats: upright four-point stars in two colours, light petals between them
//              "weave"      repeats: rows of wave-shaped leaves, a light ribbon between each two rows
//              "brackets"   repeats: open brackets, a smaller dark one in each, the rows a half step apart
//              "hex"        repeats: ringed hexagons with a dot at the heart, a small light dot between each two
//              "groove"     repeats: many thin bands flowing across together, crowding and parting
//              "boxes"      repeats: rounded squares in rings, one large where four small ones sit in the next cell
//              "zigzag"     repeats: thin zigzag bands with rounded turns, a light line between, each tooth its colour
//              "strips"     repeats: narrow columns cut into pieces of random lengths
//              "agate"      repeats: banded beans on a slanted lattice, light worms, dots and yellow blobs between
//              "serpent"    repeats: striped columns winding round a light dot at each turn
//              "ogee"       repeats: onion-shaped cells in light lines, ringed circles in each
//              "frames"     repeats: nested light frames in columns, each column a half step from the next
//   data-palette="sunset|seaside|groovy|pastel|tangerine|…" a fixed set of the period's colours (RETRO), which follows
//                light and dark; "a|b|c|d" the theme's roles (m3.ts's PALETTES); with data-colors="colorful", one of
//                the M3 Design group's bold sets (COLORFUL)
import { COLORFUL, luminance, mirror, PALETTES, roleColour } from './m3';
import { patternScale, source } from './waves';
import { SvgPen, zoomPen, type Pen } from './pen';
import { watchTheme } from '../theme/theme-watch';

export const SIXTIES = ['loops', 'lava', 'liquid', 'clover', 'halfmoons', 'rainbow', 'mesh', 'peel', 'stars', 'weave', 'brackets', 'hex', 'groove', 'boxes', 'zigzag', 'strips', 'agate', 'serpent', 'ogee', 'frames'] as const;
export type Sixties = (typeof SIXTIES)[number];
type Palette = readonly [string, string, string, string, string, string];

// The field, then five colours, picked from the references.
export const RETRO: Record<string, Palette> = {
  sunset: ['#4b2311', '#f28c38', '#de5f2a', '#b2382b', '#f5c04d', '#e57b3c'],
  seaside: ['#fbeccb', '#f29a35', '#d9491f', '#10304d', '#2f6d8a', '#e7c27e'],
  groovy: ['#f2a8cc', '#ff5a10', '#9580e0', '#d0de8a', '#d06a08', '#f2a8cc'],
  pastel: ['#f4efe9', '#ffab90', '#e9b95c', '#c0dcd4', '#a2adb5', '#f4cfc4'],
  tangerine: ['#fff9f0', '#f7941d', '#e5772d', '#c4502a', '#f7c25a', '#8a3a1c'],
  flame: ['#4a2812', '#f5841f', '#ea5f26', '#d6461c', '#c4341a', '#ad1d18'],
  maroon: ['#6e1018', '#f08a34', '#e2603a', '#f4c24e', '#ec7a2c', '#a8303a'],
  spectrum: ['#fdecb8', '#0d6189', '#4fb0b8', '#f3d08e', '#ec7a3c', '#d4432a'],
  grid: ['#fdeec4', '#f2a35a', '#e5481a', '#10304d', '#2f6d8a', '#cdb58e'],
  ember: ['#f6ece0', '#e88a40', '#e45c38', '#f2a65a', '#c94a2c', '#f7c27a'],
  melon: ['#fde4b0', '#f0909a', '#e88048', '#f7a030', '#e86c6c', '#f0b860'],
  rust: ['#f0e7d6', '#e2572c', '#383838', '#c9461f', '#5a5a5a', '#f08a4b'],
  cocoa: ['#4a3426', '#e65c25', '#f2a516', '#f6ecd8', '#c94f24', '#f5c05a'],
  mint: ['#f6ead8', '#e8522a', '#fbbf10', '#f6ead8', '#f29a60', '#ade4c8'],
  tv: ['#efe8d8', '#ff6a1a', '#f5a010', '#6b2a10', '#f7b23a', '#e85a14'],
  coast: ['#fff6ea', '#1d4878', '#e85c5c', '#f4a49c', '#fdd4a8', '#5aa894'],
  strips: ['#fbe8c8', '#6cc0c0', '#7a4a3a', '#e05038', '#f08050', '#f8c878'],
  psych: ['#fd5a53', '#fe910b', '#86d8c8', '#eae6d2', '#fa8baa', '#feb202'],
  cherry: ['#fdfdfd', '#dabcc8', '#c36c84', '#a60307', '#560106', '#a60307'],
  toffee: ['#f9e4b2', '#4b260b', '#e5820c', '#8b4709', '#4b260b', '#e5820c'],
  olive: ['#b4b237', '#fdfbea', '#fdfbea', '#fdfbea', '#fdfbea', '#fdfbea'],
};
const hsl = (hex: string): [number, number, number] => {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return [d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4, s, l];
};
const hex = ([h, s, l]: [number, number, number]) => {
  const C = (1 - Math.abs(2 * l - 1)) * s, X = C * (1 - Math.abs((h % 2) - 1)), m = l - C / 2;
  const rgb = h < 1 ? [C, X, 0] : h < 2 ? [X, C, 0] : h < 3 ? [0, C, X] : h < 4 ? [0, X, C] : h < 5 ? [X, 0, C] : [C, 0, X];
  return `#${rgb.map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
};
/**
 * A period palette's twin for a dark page (the owner, 2026-12-23: the same images in light and dark, "shall we
 * adapt?"). A light field turns dark: its creams become a deep tone of their own hue and its darkest colours a light
 * one, so what stood out still does; the other colours darken a little and calm, so they do not glare. A palette whose
 * field is already dark stays as it is.
 */
export function darkPalette(palette: readonly string[]): string[] {
  // A soft palette, every colour light (Pastel, Melon), stays soft in the dark (the owner, 2026-12-24: it "does not
  // render pastel at all", nor on "a very dark color for background"): a dusk field in the hue of its greyest colour
  // (a warm one turns muddy when dark), its colours a little dimmer and dustier, none turned dark.
  if (palette.slice(1).every(colour => hsl(colour)[2] >= 0.58)) {
    const grey = palette.slice(1).map(hsl).reduce((a, b) => (b[1] < a[1] ? b : a));
    return palette.map((colour, index) => {
      const [h, s, l] = hsl(colour);
      return index === 0 ? hex([grey[0], Math.min(grey[1], 0.14), 0.32]) : hex([h, s * 0.55, Math.min(0.78, Math.max(0.6, l * 0.92))]);
    });
  }
  if (hsl(palette[0]!)[2] <= 0.8) return [...palette];
  return palette.map(colour => {
    const [h, s, l] = hsl(colour);
    return l > 0.8 ? hex([h, Math.min(s, 0.45), 0.13]) : l < 0.3 ? hex([h, Math.min(s, 0.35), 0.82]) : hex([h, s * 0.9, l * 0.86]);
  });
}
// A period colour as CSS: itself on a light page, its dark twin on a dark one, chosen by --mtrl-pattern-light (1 under
// data-theme-mode="light", 0 otherwise; site.css), so a server-drawn header follows the mode with no script.
const modeColour = (light: string, dark: string) =>
  dark === light ? light : `color-mix(in srgb, ${light} calc(var(--mtrl-pattern-light, 0) * 100%), ${dark})`;
// Each kind's own palette when none is asked: the colours of its reference.
const OWN: Record<Sixties, string> = {
  loops: 'flame', lava: 'seaside', liquid: 'groovy', clover: 'tangerine', halfmoons: 'maroon', rainbow: 'spectrum', mesh: 'grid', peel: 'pastel',
  stars: 'ember', weave: 'melon', brackets: 'rust', hex: 'cocoa', groove: 'mint', boxes: 'tv', zigzag: 'coast', strips: 'strips',
  agate: 'psych', serpent: 'cherry', ogee: 'toffee', frames: 'olive',
};

type Colour = (index: number) => string;
type Draw = (c: Pen, w: number, h: number, colour: Colour) => void;
type Point = readonly [number, number];
/**
 * A kind: how it draws, and for one that repeats, the tile it repeats for a drawing `height` tall (its scale follows
 * the drawing's height). A repeating kind's draw fills that tile, drawing what crosses an edge on both sides.
 */
type Scene = { unit?: (height: number) => readonly [number, number]; draw: Draw };

// Seeded per drawing: the same drawing on every visit.
let random: () => number = Math.random;
const between = (low: number, high: number) => low + random() * (high - low);
const pick = (count: number) => Math.floor(random() * count);
const TAU = Math.PI * 2;
/** n mod m, never negative: a repeating tile's cell for any index. */
const wrap = (n: number, m: number) => ((n % m) + m) % m;

// A unit wider each way, so a repeated tile's copies overlap in its colour (SvgPen.repeat).
const field = (c: Pen, w: number, h: number, colour: string) => { c.fillStyle = colour; c.fillRect(-1, -1, w + 2, h + 2); };
const polygon = (c: Pen, points: readonly Point[], colour: string) => {
  if (points.length < 3) return;
  c.fillStyle = colour;
  c.beginPath();
  c.moveTo(points[0]![0], points[0]![1]);
  for (const [x, y] of points.slice(1)) c.lineTo(x, y);
  c.closePath();
  c.fill();
};
const disc = (c: Pen, x: number, y: number, r: number, colour: string) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
/** A square with its own radius at each corner, from the top left clockwise; 0 keeps a corner sharp. */
function corners(c: Pen, x: number, y: number, s: number, [tl, tr, br, bl]: readonly [number, number, number, number]) {
  const q = Math.PI / 2;
  c.beginPath();
  c.moveTo(x + tl, y);
  c.lineTo(x + s - tr, y);
  if (tr) c.arc(x + s - tr, y + tr, tr, -q, 0);
  c.lineTo(x + s, y + s - br);
  if (br) c.arc(x + s - br, y + s - br, br, 0, q);
  c.lineTo(x + bl, y + s);
  if (bl) c.arc(x + bl, y + s - bl, bl, q, 2 * q);
  c.lineTo(x, y + tl);
  if (tl) c.arc(x + tl, y + tl, tl, 2 * q, 3 * q);
  c.closePath();
  c.fill();
}
/** A lens from a to b: two arcs, each bulging `bulge` from the line between them. */
function lens(c: Pen, [ax, ay]: Point, [bx, by]: Point, bulge: number) {
  const mx = (ax + bx) / 2, my = (ay + by) / 2, half = Math.hypot(bx - ax, by - ay) / 2;
  const nx = -(by - ay) / (2 * half), ny = (bx - ax) / (2 * half);
  const r = (bulge * bulge + half * half) / (2 * bulge), d = r - bulge;
  c.beginPath();
  for (const side of [1, -1]) {
    const cx = mx + nx * d * side, cy = my + ny * d * side;
    const [fx, fy, tx, ty] = side === 1 ? [ax, ay, bx, by] : [bx, by, ax, ay];
    const from = Math.atan2(fy - cy, fx - cx), to = Math.atan2(ty - cy, tx - cx);
    let sweep = to - from;
    while (sweep > Math.PI) sweep -= TAU;
    while (sweep < -Math.PI) sweep += TAU;
    c.arc(cx, cy, r, from, to, sweep < 0);
  }
  c.closePath();
  c.fill();
}
/** A four-point star, its points r from (x, y), its sides curving in; `body` fattens it. */
function star(c: Pen, x: number, y: number, r: number, body = 0.12) {
  const k = r * body;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x + k, y - k, x + r, y);
  c.quadraticCurveTo(x + k, y + k, x, y + r);
  c.quadraticCurveTo(x - k, y + k, x - r, y);
  c.quadraticCurveTo(x - k, y - k, x, y - r);
  c.closePath();
  c.fill();
}
/** A curve's points moved `by` square to it, to its left as it runs: an even band either side of a line. */
function offset(points: readonly Point[], by: number): Point[] {
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)]!, b = points[Math.min(points.length - 1, i + 1)]!;
    const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy) || 1;
    return [p[0] + (dy / length) * by, p[1] - (dx / length) * by] as Point;
  });
}
/** Points along a Catmull-Rom curve through the given points, `steps` between each two. */
function through(points: readonly Point[], steps: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!, p1 = points[i]!, p2 = points[i + 1]!, p3 = points[Math.min(points.length - 1, i + 2)]!;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const at = (a: number, b: number, c2: number, d: number) => 0.5 * (2 * b + (-a + c2) * t + (2 * a - 5 * b + 4 * c2 - d) * t2 + (-a + 3 * b - 3 * c2 + d) * t3);
      out.push([at(p0[0], p1[0], p2[0], p3[0]), at(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(points.at(-1)!);
  return out;
}
/** The points of y = f(x) from x0 to x1. */
const curve = (f: (x: number) => number, x0: number, x1: number, step: number): Point[] => {
  const points: Point[] = [];
  for (let x = x0; x < x1 + step; x += step) points.push([x, f(x)]);
  return points;
};
/**
 * Four-point stars on a diamond lattice, a apart: one at each (i·a, j·a) with i + j even, in its own colour, and a light
 * lens on each side of each, bulging `bulge` of the side's length, so the light shows as circles crossing.
 */
function diamonds(c: Pen, uw: number, uh: number, a: number, colourAt: (i: number, j: number) => string, light: string, bulge: number) {
  const cols = Math.round(uw / a), rows = Math.round(uh / a);
  for (let i = -1; i <= cols + 1; i++) for (let j = -1; j <= rows + 1; j++) {
    if (wrap(i + j, 2)) continue;
    const x = i * a, y = j * a;
    polygon(c, [[x, y - a], [x + a, y], [x, y + a], [x - a, y]], colourAt(i, j));
  }
  // Every lens on a drawn star's sides, those past the edges too, so a repeated copy draws only whole stars.
  c.fillStyle = light;
  for (let i = -2; i <= cols + 1; i++) for (let j = -2; j <= rows + 2; j++) {
    if (!wrap(i + j, 2)) continue;
    const x = i * a, y = j * a, b = a * Math.SQRT2 * bulge;
    lens(c, [x, y], [x + a, y + a], b);
    lens(c, [x, y], [x + a, y - a], b);
  }
}

export const sixtiesScenes: Record<Sixties, Scene> = {
  loops: {
    // Two columns, a half step apart, and one motif's height.
    unit: h => { const p = h / 3.6; return [2 * p, 1.7 * p]; },
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const p = uw / 2, period = uh, R = p * 0.44, o = p * 0.12;
      const rings = [1, 0.79, 0.59, 0.4, 0.22].map((share, k) => [R * share, k + 1] as const);
      const motifs: Point[] = [];
      for (let row = -2; row <= 2; row++) for (let col = -1; col <= 2; col++) motifs.push([col * p + p / 2, row * period + (wrap(col, 2) ? period / 2 : 0)]);
      const top = Math.min(...motifs.map(([, y]) => y)), bottom = Math.max(...motifs.map(([, y]) => y));
      // Each motif is a 9: three quarters of its rings round, the right halves running down as stripes to the next
      // motif and the left halves up to the last, each motif over the stripes with a border of the field.
      for (const [r, k] of rings) {
        c.fillStyle = colour(k);
        // Only between two motifs both drawn, so each leg has a motif over each end.
        for (const [x, y] of motifs) {
          if (y + period <= bottom + 0.5) c.fillRect(x, y - 0.5, r, period + 1);
          if (y - period >= top - 0.5) c.fillRect(x - r, y - period - 0.5, r, period + 1);
        }
      }
      const pie = (x: number, y: number, r: number) => { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, Math.PI / 2, TAU); c.closePath(); c.fill(); };
      for (const [x, y] of motifs) {
        c.fillStyle = colour(0);
        pie(x, y, R + o);
        for (const [r, k] of rings) { c.fillStyle = colour(k); pie(x, y, r); }
      }
    },
  },
  lava: {
    // Four columns (their four colours) and one bead's height.
    unit: h => { const p = h / 7.9; return [4 * p, 1.8 * p]; },
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const p = uw / 4, period = uh, a = p * 0.36, gap = p * 0.24;
      // Rounder than a sine: the beads swell and narrow quickly, and stay full between.
      const swell = (v: number) => Math.sign(v) * Math.abs(v) ** 0.6;
      // The edge before column b: out of step with the next edge, so a column swells where its neighbours narrow.
      const edge = (b: number): Point[] => {
        const points: Point[] = [];
        for (let y = -period / 2; y <= uh + period / 2; y += period / 48) points.push([b * p + (wrap(b, 2) ? -1 : 1) * a * swell(Math.sin((TAU * y) / period)), y]);
        return points;
      };
      for (let i = -1; i <= 4; i++) polygon(c, [...offset(edge(i), gap / 2), ...offset(edge(i + 1), -gap / 2).reverse()], colour(1 + wrap(i, 4)));
    },
  },
  liquid: {
    draw: (c, w, h, colour) => {
      const size = Math.hypot(w, h) * 1.2, step = h / 13, bands = Math.ceil(size / step);
      const waves = Array.from({ length: 3 }, (_, m) => ({ a: (h * between(0.14, 0.22)) / (m + 1), k: (TAU * between(0.6, 1.4) * (m + 1)) / size, p: between(0, TAU), d: between(0.25, 0.6) }));
      // Two sideways pulls, so the bands fold back on themselves into curls.
      const warps = [0, 1].map(m => ({ a: (h * between(0.18, 0.24)) / (m + 1), k: (TAU * between(0.8, 1.3) * (m + 1)) / size, p: between(0, TAU) }));
      const order = [1, 5, 4, 3, 2];
      c.save();
      c.translate(w / 2, h / 2);
      c.rotate(between(-0.5, 0.5));
      c.translate(-size / 2, -size / 2);
      field(c, size, size, colour(order[bands % 5]!));
      // From the bottom up, each band fills all above its lower edge, so each shows between two edges.
      for (let j = bands - 1; j >= 0; j--) {
        const edge: Point[] = [];
        for (let t = -size * 0.15; t <= size * 1.15; t += size / 220) {
          const y = (j + 1) * step + waves.reduce((sum, { a, k, p, d }) => sum + a * Math.sin(k * t + p + j * d), 0);
          edge.push([t + warps.reduce((sum, { a, k, p }) => sum + a * Math.sin(k * y + p), 0), y]);
        }
        polygon(c, [...edge, [edge.at(-1)![0], -size], [edge[0]![0], -size]], colour(order[j % 5]!));
      }
      c.restore();
    },
  },
  clover: {
    // One flower: two cells by two.
    unit: h => [h / 4, h / 4],
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(1));
      const s = uw / 2, gap = s * 0.035, inner = s - 2 * gap, round = inner * 0.8;
      c.fillStyle = colour(0);
      // Hearts and stars take turns at the cells' corners: a petal is sharp at its two hearts, round at its two stars.
      for (let i = -1; i <= 2; i++) for (let j = -1; j <= 2; j++) corners(c, i * s + gap, j * s + gap, inner, wrap(i + j, 2) ? [round, 0, round, 0] : [0, round, 0, round]);
    },
  },
  halfmoons: {
    // Four cells by four, each turned and coloured at random.
    unit: h => [h, h],
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const n = 4, t = uw / n, gap = t * 0.035, split = t * 0.02, inner = t - 2 * gap, mid = inner / 2, depth = (inner - split) / 2;
      // A half-disc as wide as the cell and as deep as half of it, its flat side at (0, y), its dome upward.
      const half = (y: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.ellipse(0, y, mid, depth, 0, Math.PI, TAU); c.closePath(); c.fill(); };
      const cells = Array.from({ length: n * n }, () => ({ way: pick(4), a: colour(1 + pick(5)), b: colour(1 + pick(5)) }));
      // A cell past each edge too, the one the tile has at the other edge.
      for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) {
        const { way, a, b } = cells[wrap(i, n) * n + wrap(j, n)]!;
        // Two half-discs, each filling its half of the cell, turned the same way, one of four.
        c.save();
        c.translate(i * t + gap + mid, j * t + gap + mid);
        c.rotate((way * Math.PI) / 2);
        half(-split / 2, a);
        half(mid, b);
        c.restore();
      }
    },
  },
  rainbow: {
    draw: (c, w, h, colour) => {
      field(c, w, h, colour(0));
      const jitter = (v: number) => v + between(-0.008, 0.008);
      const keys: Point[] = [[-0.12, 1.25], [0.04, 0.72], [0.2, 0.46], [0.42, 0.47], [0.62, 0.62], [0.76, 0.72], [0.805, 0.5], [0.8, 0.16], [0.84, 0.07], [0.91, 0.17], [1.08, 0.52]]
        .map(([x, y]) => [jitter(x!) * w, jitter(y!) * h] as Point);
      const line = through(keys, 30);
      const lengths = line.map((_, i) => (i ? Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]) : 0));
      const total = lengths.reduce((a, b) => a + b, 0);
      let run = 0;
      const widths = line.map((_, i) => { run += lengths[i]!; return h * (0.05 + 0.85 * (1 - run / total) ** 1.7); });
      const normals = offset(line, 1).map((q, i) => [q[0] - line[i]![0], q[1] - line[i]![1]] as Point);
      const bands = 5;
      for (let k = 0; k < bands; k++) {
        const outer: Point[] = [], inner: Point[] = [];
        line.forEach((p, i) => {
          const width = widths[i]!, n = normals[i]!, from = -width / 2 + (k * width) / bands, to = from + width / bands + 0.4;
          outer.push([p[0] - n[0] * from, p[1] - n[1] * from]);
          inner.push([p[0] - n[0] * to, p[1] - n[1] * to]);
        });
        polygon(c, [...outer, ...inner.reverse()], colour(1 + k));
      }
    },
  },
  mesh: {
    // Ten cells by eight; the warp repeats with the tile.
    unit: h => { const s = h / 7.6; return [10 * s, 8 * s]; },
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const cols = 10, rows = 8, s = uw / cols, line = Math.max(0.6, s * 0.02), kx = TAU / uw, ky = TAU / uh;
      const ph = Array.from({ length: 4 }, () => between(0, TAU));
      // A squeeze along each axis (the grid crowds and opens) and a gentle sway across it.
      const at = (i: number, j: number): Point => {
        const x = i * s, y = j * s;
        return [x + (0.38 / (2 * kx)) * Math.sin(2 * kx * x + ph[0]!) + s * 0.3 * Math.sin(ky * y + ph[1]!), y + (0.38 / (2 * ky)) * Math.sin(2 * ky * y + ph[2]!) + s * 0.3 * Math.sin(kx * x + ph[3]!)];
      };
      const fine = 4;
      for (let j = -1; j <= rows + 1; j++) {
        const points: Point[] = [];
        for (let i = -1 * fine; i <= (cols + 1) * fine; i++) points.push(at(i / fine, j));
        polygon(c, [...offset(points, line / 2), ...offset(points, -line / 2).reverse()], colour(5));
      }
      for (let i = -1; i <= cols + 1; i++) {
        const points: Point[] = [];
        for (let j = -1 * fine; j <= (rows + 1) * fine; j++) points.push(at(i, j / fine));
        polygon(c, [...offset(points, line / 2), ...offset(points, -line / 2).reverse()], colour(5));
      }
      const starred = Array.from({ length: cols * rows }, () => random() < 0.5);
      c.fillStyle = colour(2);
      for (let i = -1; i <= cols + 1; i++) for (let j = -1; j <= rows + 1; j++) if (starred[wrap(i, cols) * rows + wrap(j, rows)]) { const [x, y] = at(i, j); star(c, x, y, s * 0.21, 0.05); }
    },
  },
  peel: {
    // Eight stars by eight, coloured at random, no two neighbours alike.
    unit: h => [h, h],
    draw: (c, uw, uh, colour) => {
      const n = 4, rows = 2 * n, grid: number[] = [];
      for (let j = 0; j < rows; j++) for (let m = 0; m < n; m++) {
        const above = wrap(j - 1, rows) * n, near = [m ? grid[j * n + m - 1] : undefined, ...[-1, 0, 1].map(d => grid[above + wrap(m + d, n)])];
        let k = 1 + pick(5);
        for (let tries = 0; tries < 5 && near.includes(k); tries++) k = 1 + (k % 5);
        grid.push(k);
      }
      diamonds(c, uw, uh, uw / (2 * n), (i, j) => colour(grid[wrap(j, rows) * n + wrap(Math.floor(i / 2), n)]!), colour(0), 0.2);
    },
  },
  stars: {
    // Two stars by two, each colour twice.
    unit: h => [h / 2, h / 2],
    draw: (c, uw, uh, colour) => diamonds(c, uw, uh, uw / 4, (i, j) => colour(1 + wrap((i + j) / 2, 2)), colour(0), 0.19),
  },
  weave: {
    // One leaf long and four rows: each row's leaves a quarter of a leaf before the last's.
    unit: h => { const p = h / 11.5; return [4 * p, 4 * p]; },
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const p = uh / 4, k = TAU / uw, shift = -Math.PI / 2, d = p * 0.62, a = d / (2 * Math.sin(Math.abs(shift) / 2));
      // A row's leaves lie between its top edge and its bottom edge a quarter wave on: the two meet once a wave,
      // where one leaf ends and the next begins. The light ribbon below keeps its width.
      for (let j = -2; j <= 5; j++) {
        const top = curve(x => j * p + a * Math.sin(k * x + j * shift), -uw, 2 * uw, uw / 48);
        const bottom = curve(x => j * p + d + a * Math.sin(k * x + (j + 1) * shift), -uw, 2 * uw, uw / 48);
        polygon(c, [...top, ...bottom.reverse()], colour(1 + wrap(j, 4)));
      }
    },
  },
  brackets: {
    // One bracket wide and two rows.
    unit: h => { const P = h / 4; return [P, 2 * 0.476 * P]; },
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const P = uw, u = P * 0.905, r = P * 0.38, s = P * 0.095, rise = uh / 2;
      const bracket = (x: number, y: number, width: number, height: number, thick: number, fill: string) => {
        c.fillStyle = fill;
        c.fillRect(x, y, thick, height);
        c.fillRect(x + width - thick, y, thick, height);
        c.fillRect(x, y + height - thick, width, thick);
      };
      for (let j = -1; j <= 2; j++) for (let i = -1; i <= 1; i++) {
        const x = i * P + (wrap(j, 2) ? P / 2 : 0), y = j * rise, inset = s + P * 0.095;
        bracket(x, y, u, r, s, colour(1));
        bracket(x + inset, y, u - 2 * inset, P * 0.22, P * 0.11, colour(2));
      }
    },
  },
  hex: {
    // One hexagon wide and two rows.
    unit: h => { const R = h / 8.8, across = Math.sqrt(3) * R + R * 0.42; return [across, across * Math.sqrt(3)]; },
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const across = uw, down = uh / 2, R = across / (Math.sqrt(3) + 0.42);
      const hexagon = (x: number, y: number, radius: number, fill: string) => polygon(c, Array.from({ length: 6 }, (_, n) => {
        const angle = Math.PI / 6 + (n * Math.PI) / 3;
        return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)] as Point;
      }), fill);
      for (let j = -1; j <= 2; j++) for (let i = -1; i <= 1; i++) {
        const x = i * across + (wrap(j, 2) ? across / 2 : 0), y = j * down;
        hexagon(x, y, R, colour(2));
        hexagon(x, y, R * 0.8, colour(1));
        disc(c, x, y, R * 0.27, colour(0));
        disc(c, x + across / 2, y, R * 0.11, colour(3));
      }
    },
  },
  groove: {
    // Twenty-five bands (five rounds of the five colours) and a long stretch across; the flow repeats with the tile.
    unit: h => { const p = h / 17; return [2.2 * h, 25 * p]; },
    draw: (c, uw, uh, colour) => {
      const bands = 25, p = uh / bands;
      const terms = ([[1, 0, 1.6], [2, 0, 0.8], [4, 0, 0.3], [3, 1, 0.6], [1, 1, 1.3], [2, 1, 0.7]] as const).map(([nx, ny, a]) => ({ nx, ny, a: p * a * between(0.8, 1.2), phase: between(0, TAU) }));
      const at = (x: number, y: number) => y + terms.reduce((sum, t) => sum + t.a * Math.sin(TAU * ((t.nx * x) / uw + (t.ny * y) / uh) + t.phase), 0);
      for (let j = -4; j <= bands + 4; j++) {
        const top = curve(x => at(x, j * p), -8, uw + 8, uw / 200), bottom = curve(x => at(x, (j + 1) * p), -8, uw + 8, uw / 200);
        polygon(c, [...top, ...bottom.reverse()], colour(1 + wrap(j, 5)));
      }
    },
  },
  boxes: {
    // Four cells by four: big and small boxes take turns, the rings at random.
    unit: h => [(h / 3.8) * 4, (h / 3.8) * 4],
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const n = 4, cell = uw / n, gap = cell * 0.012, shares = [1, 0.8, 0.6, 0.36];
      const bigRings = [[2, 1, 3, 0], [1, 2, 3, 0]] as const;
      const smallRings = [[3, 1, 2, 0], [2, 1, 3, 0], [1, 2, 3, 0], [3, 2, 1, 0]] as const;
      const choices = Array.from({ length: n * n }, () => ({ big: bigRings[pick(2)]!, small: [0, 1, 2, 3].map(() => smallRings[pick(4)]!) }));
      const boxes: { x: number; y: number; size: number; rings: readonly number[] }[] = [];
      // A cell past each edge too, the one the tile has at the other edge.
      for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) {
        const x = i * cell, y = j * cell, { big, small: smalls } = choices[wrap(i, n) * n + wrap(j, n)]!;
        if (wrap(i + j, 2) === 0) boxes.push({ x: x + gap, y: y + gap, size: cell - 2 * gap, rings: big });
        else ([[0, 0], [1, 0], [0, 1], [1, 1]] as const).forEach(([dx, dy], q) => {
          const small = cell / 2;
          boxes.push({ x: x + dx * small + gap, y: y + dy * small + gap, size: small - 2 * gap, rings: smalls[q]! });
        });
      }
      // Ring by ring across the tile: the boxes never overlap, and each colour's run stays together.
      shares.forEach((share, k) => {
        for (const { x, y, size, rings } of boxes) {
          const inner = size * share, at = (size - inner) / 2;
          c.fillStyle = colour(rings[k]!);
          c.beginPath();
          c.roundRect(x + at, y + at, inner, inner, inner * 0.32);
          c.fill();
        }
      });
    },
  },
  zigzag: {
    // Five columns and fifteen teeth: the columns lean, so that after fifteen teeth each has moved over five columns.
    unit: h => [h, (15 * h) / 9],
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const p = uw / 5, lambda = uh / 15, lean = uw / uh, a = p * 0.55, line = lambda * 0.12;
      // The lines run down the tile, leaning right and swinging far to each side: a zigzag with straight runs and
      // rounded turns. Each column between two lines keeps one colour.
      const round = Math.asin(0.92);
      const swing = (y: number) => Math.asin(0.92 * Math.cos((TAU * y) / lambda)) / round;
      const down = (x0: number): Point[] => {
        const points: Point[] = [];
        for (let y = -lambda; y <= uh + lambda + 1e-6; y += lambda / 12) points.push([x0 + lean * y + a * swing(y), y]);
        return points;
      };
      for (let j = -7; j <= 5; j++) {
        const left = offset(down(j * p), line / 2), right = offset(down((j + 1) * p), -line / 2);
        polygon(c, [...left, ...right.reverse()], colour(1 + wrap(j, 5)));
      }
    },
  },
  strips: {
    // Sixteen columns, each cut into pieces that wrap from the tile's foot to its head.
    unit: h => [(h / 20) * 16, h],
    draw: (c, uw, uh, colour) => {
      const n = 16, width = uw / n;
      type Piece = { from: number; to: number; k: number };
      const columns: Piece[][] = [];
      // The colour the column before has at height y, to keep two neighbours from sharing one.
      const beside = (y: number) => columns.at(-1)?.find(({ from, to }) => wrap(y - from, uh) < to - from)?.k;
      for (let i = 0; i < n; i++) {
        const lengths: number[] = [];
        for (let sum = 0; sum < uh * 0.85; ) { const length = uh * between(0.18, 0.5); lengths.push(length); sum += length; }
        const scale = uh / lengths.reduce((a, b) => a + b, 0);
        let y = between(0, uh), last = -1;
        const pieces: Piece[] = [];
        for (const length of lengths) {
          const size = length * scale;
          let k = pick(6);
          for (let tries = 0; tries < 6 && (k === last || k === beside(y + size / 2)); tries++) k = (k + 1) % 6;
          pieces.push({ from: wrap(y, uh), to: wrap(y, uh) + size, k });
          last = k;
          y += size;
        }
        columns.push(pieces);
      }
      // The first column again after the last, and each piece a tile above and below, so the tile's edges wrap.
      for (let i = 0; i <= n; i++) for (const { from, to, k } of columns[i % n]!) for (const copy of [-uh, 0, uh]) {
        c.fillStyle = colour(k);
        c.fillRect(i * width, from + copy, width + 0.5, to - from + 0.5);
      }
    },
  },
  agate: {
    // Five paisleys on a slanted lattice, (3, 1) and (−2, 1) units apart: five units square.
    unit: h => [(5 * h) / 6.1, (5 * h) / 6.1],
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const u = uw / 5, tilt = 0.4;
      type Shape = { points: Point[]; fill: string };
      // A closed blob round (x, y): radii from `radius(θ)`, in units, turned by `turn`.
      const blob = (x: number, y: number, turn: number, radius: (t: number) => [number, number], fill: string): Shape => {
        const points: Point[] = [], cos = Math.cos(turn), sin = Math.sin(turn);
        for (let k = 0; k < 48; k++) {
          const t = (k / 48) * TAU, [rx, ry] = radius(t), px = rx * Math.cos(t) * u, py = ry * Math.sin(t) * u;
          points.push([x + px * cos - py * sin, y + px * sin + py * cos]);
        }
        return { points, fill };
      };
      // A band along a path, `from` to `to` units either side of it, tapering at both ends.
      const band = (path: Point[], from: number, to: number, fill: string): Shape => {
        const n = path.length - 1, taper = (i: number) => Math.sqrt(Math.sin((Math.PI * i) / n)) * 0.85 + 0.15;
        const normal = offset(path, 1);
        const side = (by: number) => path.map((p, i) => {
          const q = normal[i]!, k = by * u * taper(i);
          return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k] as Point;
        });
        return { points: [...side(to), ...side(from).reverse()], fill };
      };
      // The bean: outside in, a pink edge, the field, a cream line, the field, teal, the field, an orange heart.
      const bean = (scale: number, heart: number) => (t: number): [number, number] => {
        const r = scale * (1 + 0.06 * Math.cos(t) + 0.04 * Math.sin(3 * t)) - heart * 0.06 * (1 - Math.cos(t + 0.6));
        return [r * 0.66, r * 0.88];
      };
      const motif = (x: number, y: number): Shape[][] => {
        const tail: Point[] = [];
        for (let s = 0; s <= 30; s++) { const v = s / 30; tail.push([x + (0.45 + 1.95 * v) * u, y + (0.05 + 0.42 * v - 0.16 * Math.sin(TAU * v)) * u]); }
        return [
          [blob(x - 0.95 * u, y + 0.2 * u, 0.5, t => { const r = 0.62 * (1 + 0.32 * Math.cos(3 * t + 0.4) + 0.08 * Math.cos(5 * t)); return [r, r * 0.95]; }, colour(5))],
          [band(tail, -0.32, 0.3, colour(4)), band(tail, -0.2, 0.3, colour(2)), band(tail, -0.2, 0.21, colour(0))],
          [blob(x - 0.06 * u, y - 1.08 * u, -0.3, t => [0.46 * (1 + 0.12 * Math.sin(2 * t)), 0.19 * (1 + 0.3 * Math.cos(t))], colour(3)),
            blob(x + 0.12 * u, y + 0.8 * u, -0.1, t => [0.21, 0.12 * (1 + 0.5 * Math.sin(t))], colour(3)),
            blob(x - 0.9 * u, y - 0.7 * u, 0, () => [0.12, 0.12], colour(3))],
          ([[1, 4], [0.86, 0], [0.8, 3], [0.74, 0], [0.66, 2], [0.53, 0], [0.4, 1]] as const).map(([scale, k]) => blob(x, y, tilt, bean(scale, k === 1 ? 1 : 0), colour(k))),
        ];
      };
      // Motifs near the tile, layer by layer: each layer draws every shape that reaches the tile or anything drawn under
      // it, so a repeated copy redraws in order whatever it covers.
      const base: Point[] = [[0, 0], [3, 1], [1, 2], [4, 3], [2, 4]];
      const motifs = base.flatMap(([bx, by]) => [-2, -1, 0, 1, 2].flatMap(i => [-2, -1, 0, 1, 2].map(j => motif((bx + 5 * i) * u, (by + 5 * j) * u))));
      const box = (points: readonly Point[]) => points.reduce(([a, b, c2, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c2, x), Math.max(d, y)], [Infinity, Infinity, -Infinity, -Infinity]);
      let reach = [-1, -1, uw + 1, uh + 1];
      for (let layer = 0; layer < 4; layer++) {
        const drawn = motifs.map(m => m[layer]!).filter(shapes => shapes.some(({ points }) => {
          const [x0, y0, x1, y1] = box(points);
          return x1! > reach[0]! && x0! < reach[2]! && y1! > reach[1]! && y0! < reach[3]!;
        }));
        const next = [...reach];
        for (const shapes of drawn) for (const { points, fill } of shapes) {
          polygon(c, points, fill);
          const [x0, y0, x1, y1] = box(points);
          next[0] = Math.min(next[0]!, x0!); next[1] = Math.min(next[1]!, y0!); next[2] = Math.max(next[2]!, x1!); next[3] = Math.max(next[3]!, y1!);
        }
        reach = next;
      }
    },
  },
  serpent: {
    // One column, and two targets down it.
    unit: h => [(1.71 * h) / 6.2, (2 * h) / 6.2],
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const D = uh / 2, x = uw / 2;
      // Two targets by turns down the column, each a light dot in five rings: light pink, pink, red, dark, red outward
      // round the larger dot, and the same rings mirrored round the smaller, so a ring ρ from one dot meets the same
      // ring D − ρ from the next and the line between them never shows. The larger lie over the smaller on the right
      // and under them on the left, so the rings wind as an S.
      const large: readonly [number, number][] = [[0.855, 3], [0.73, 4], [0.575, 3], [0.43, 2], [0.285, 1], [0.13, 0]];
      const small: readonly [number, number][] = [[0.855, 1], [0.715, 2], [0.57, 3], [0.425, 4], [0.27, 3], [0.123, 0]];
      const target = (k: number, half?: 'left' | 'right') => {
        for (const [ring, [r, n]] of (wrap(k, 2) ? small : large).entries()) {
          c.fillStyle = colour(n); c.beginPath();
          // A half runs a sliver past the axis, each ring further than the one under it, so every ring's edge lies on
          // the next half, in the same colour there, and no seam shows.
          if (half) { const over = (half === 'left' ? 1 : -1) * D * 0.004 * (ring + 1); c.arc(x, k * D, r * D, -Math.PI / 2, Math.PI / 2, half === 'left'); c.lineTo(x + over, k * D + r * D); c.lineTo(x + over, k * D - r * D); c.closePath(); }
          else c.arc(x, k * D, r * D, 0, TAU);
          c.fill();
        }
      };
      // Whole targets first, then the halves that lie over: each half's straight edge falls on its own colours, so it
      // never shows, and a copy draws every half over a target it draws.
      for (let k = -1; k <= 3; k++) target(k);
      for (let k = -2; k <= 4; k++) target(k, wrap(k, 2) ? 'left' : 'right');
    },
  },
  ogee: {
    // One onion wide and two rows, the second a half step over.
    unit: h => [h / 3.44, (2 * h) / 3.94],
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const P = uw, H = uh / 2, W = P / 2, line = P * 0.09;
      // An onion: its sides swell from a point at the top to its widest at the middle and back, g(v) + g(1 − v) = 1, so
      // the onions of one row fit those of the next; each is cut in by half the light line round it.
      const g = (v: number) => (1 + Math.cos(Math.PI * v)) / 2, slope = (v: number) => (W * Math.PI * Math.sin(Math.PI * v)) / (2 * H);
      const side: Point[] = [];
      for (let s = 0; s <= 48; s++) {
        const y = -H + (s / 48) * 2 * H, v = Math.abs(y) / H, x = W * g(v) - (line / 2) * Math.sqrt(1 + slope(v) ** 2);
        if (x > 0) side.push([x, y]);
      }
      const onion = (x: number, y: number) => polygon(c, [...side.map(([px, py]) => [x + px, y + py] as Point), ...side.map(([px, py]) => [x - px, y + py] as Point).reverse()], colour(1));
      for (let j = -1; j <= 2; j++) for (let i = -1; i <= 1; i++) {
        const x = i * P + (wrap(j, 2) ? P / 2 : 0), y = j * H;
        onion(x, y);
        disc(c, x, y, P * 0.39, colour(2));
        disc(c, x, y, P * 0.28, colour(3));
        disc(c, x, y, P * 0.165, colour(4));
      }
    },
  },
  frames: {
    // Two columns of frames and one frame's height, the second column a half step down.
    unit: h => [(2 * 9.33 * h) / (17 * 2.91), h / 2.91],
    draw: (c, uw, uh, colour) => {
      field(c, uw, uh, colour(0));
      const P = uw / 2, T = uh, l = T / 17, H = T - 2.5 * l, inset = l / 2 + 1.3 * l;
      const light = (x: number, y: number, w: number, h: number) => { c.fillStyle = colour(1); c.fillRect(x, y, w, h); };
      // Each frame: a light outline, its sides shared with the next columns' and cut where theirs have their gap, then
      // the field, a light ring, and the field inside. Light is only drawn on the field, so the order never shows.
      const gap = [H - T / 2 + l / 2, T / 2 - l / 2]; // a neighbour's gap, from a frame's top
      for (let j = -1; j <= 2; j++) for (let k = -2; k <= 1; k++) {
        const x = j * P, y = k * T + (wrap(j, 2) ? T / 2 : 0);
        light(x - l / 2, y - l / 2, P + l, l);
        light(x - l / 2, y + H - l / 2, P + l, l);
        for (const side of [x - l / 2, x + P - l / 2]) {
          light(side, y - l / 2, l, gap[0]! + l / 2);
          light(side, y + gap[1]!, l, H + l / 2 - gap[1]!);
        }
        light(x + inset, y + inset, P - 2 * inset, H - 2 * inset);
        c.fillStyle = colour(0);
        c.fillRect(x + inset + l, y + inset + l, P - 2 * inset - 2 * l, H - 2 * inset - 2 * l);
      }
    },
  },
};

/** Whether a kind repeats: one tile, drawn once and repeated. */
export const sixtiesRepeats = (kind: string): boolean => Boolean(sixtiesScenes[kind as Sixties]?.unit);

/** A tile's kind, colours and seed, from its attributes. */
function settings(read: (name: string) => string | undefined) {
  const asked = read('shape') ?? '';
  const scene: Sixties = (SIXTIES as readonly string[]).includes(asked) ? asked as Sixties : 'loops';
  const palette = read('palette') ?? OWN[scene];
  // A bold M3 set stays as it is in both modes; a period palette, the kind's own when none fits, follows the mode.
  const bold = read('colors') === 'colorful' ? COLORFUL[palette] ?? null : null;
  const roles = bold ? null : RETRO[palette] ? null : PALETTES[palette] ?? null;
  const fixed = bold ?? (roles ? null : RETRO[palette] ?? RETRO[OWN[scene]]!);
  return { scene, fixed, retro: !bold && !roles, roles, seed: read('seed') ?? scene, zoom: patternScale(read('scale'), sixtiesScenes[scene].unit ? 0.2 : 1) };
}

/**
 * A Sixties pattern as an SVG, for a tile about width × height pixels: the server's drawing of a page's header tile,
 * there at first paint (src/server/pattern-render.ts). Theme colours are CSS variables, so the mode recolours it. A
 * repeating kind is one <pattern> tile, filling the drawing.
 */
export function sixtiesSvg(read: (name: string) => string | undefined, width: number, height: number): string {
  const { scene, fixed, retro, roles, seed, zoom } = settings(read);
  const { unit, draw } = sixtiesScenes[scene];
  random = source(seed);
  const pen = new SvgPen(width, height);
  zoomPen(pen, width, height, zoom);
  const colourOf = (index: number) => `var(--c${index})`;
  // The tile's size on the SVG's grid of tenths, so what one copy draws past its edge meets the next copy exactly.
  if (unit) { const [uw, uh] = unit(height).map(size => Math.round(size * 10) / 10) as [number, number]; pen.repeat(uw, uh, tile => draw(tile, uw, uh, colourOf)); }
  else draw(pen, width, height, colourOf);
  const dark = fixed && retro ? darkPalette(fixed) : null;
  const colours = fixed ? fixed.map((colour, index) => dark ? modeColour(colour, dark[index]!) : colour) : roles!.map(roleColour);
  return pen.svg(colours.map((colour, index) => `--c${index}:${colour}`).join(';'));
}

/**
 * Draws a Sixties pattern on a canvas in the tile: the browser's way, quick however many tiles a page has. Drawn again
 * at its size, and in the theme's colours when they change. A repeating kind draws its tile once, on a canvas of its
 * own, and fills the tile with it. Returns a cleanup.
 */
export function drawSixties(tile: HTMLElement, read: (name: string) => string | undefined): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'pattern-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  tile.prepend(canvas);
  const context = canvas.getContext('2d');
  if (!context) return () => canvas.remove();
  const { scene, fixed, retro, roles, seed, zoom } = settings(read);
  const { unit, draw } = sixtiesScenes[scene];
  let size = { width: 0, height: 0 }, colours: string[] = [];
  const readColours = () => {
    const style = getComputedStyle(tile);
    const value = (name: string) => style.getPropertyValue(`--mtrl-sys-color-${name}`).trim();
    const light = luminance(context, value('surface')) > 0.5;
    if (fixed) { colours = retro && !light ? darkPalette(fixed) : [...fixed]; return; }
    colours = roles!.map(names => names.split('|').map((name, index) => value(index === 0 && light ? mirror(name) : name)).find(Boolean) || '#888');
  };
  const paint = () => {
    const { width, height } = size;
    if (!width || !height) return;
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    random = source(seed);
    zoomPen(context as unknown as Pen, width, height, zoom);
    const colourOf = (index: number) => colours[index] ?? '#888';
    if (!unit) { draw(context as unknown as Pen, width, height, colourOf); return; }
    const [uw, uh] = unit(height);
    const piece = document.createElement('canvas');
    piece.width = Math.max(1, Math.round(uw * scale * zoom)); piece.height = Math.max(1, Math.round(uh * scale * zoom));
    const pieceContext = piece.getContext('2d');
    if (!pieceContext) return;
    pieceContext.setTransform(piece.width / uw, 0, 0, piece.height / uh, 0, 0);
    draw(pieceContext as unknown as Pen, uw, uh, colourOf);
    const repeat = context.createPattern(piece, 'repeat');
    if (!repeat) return;
    repeat.setTransform(new DOMMatrix().scale(uw / piece.width, uh / piece.height));
    context.fillStyle = repeat;
    // The tile's area in the zoomed space: wider than the tile when zoomed out.
    context.fillRect(width / 2 - width / (2 * zoom), height / 2 - height / (2 * zoom), width / zoom, height / zoom);
  };
  const resize = new ResizeObserver(([entry]) => {
    if (!entry) return;
    size = { width: entry.contentRect.width, height: entry.contentRect.height };
    if (!colours.length) readColours();
    paint();
  });
  resize.observe(tile);
  const unwatch = watchTheme(tile, () => { readColours(); paint(); });
  return () => { resize.disconnect(); unwatch(); canvas.remove(); };
}
