// The Sixties group of patterns (the owner, 2026-12-23: "a new set of patterns from the 60's", to use on md3.io): our
// own patterns in the manner of the sixties and seventies, after the owner's references, built from geometry and
// not traced. The same Pen as the M3 Design group (m3.ts): the server draws a page's header as an SVG, there
// at first paint, and the browser draws a gallery's tiles on canvases. Still, and the same drawing on every visit:
// the random choices are seeded by the kind's name; data-seed picks another.
//   data-shape="loops"      nested striped arches, the columns a half step apart, each row over the legs of the last
//              "lava"       columns that swell and narrow, each out of step with the next, a gap of even width between
//              "liquid"     broad bands that flow across the tile, pinching and swelling
//              "clover"     flowers of four square petals, each rounded at the corner away from the heart, so a
//                           star shows where four flowers meet
//              "halfmoons"  a grid of cells, each holding two half-discs turned one of four ways
//              "rainbow"    one band of stripes sweeping across the field, narrowing as it goes
//              "mesh"       a softly warped grid, a four-point star at most of its crossings
//              "peel"       overlapping circles: light lenses between coloured four-point stars
//              "stars"      the same circles turned an eighth: upright stars of two colours, each next to the other
//              "weave"      rows of wave-shaped leaves, each row's crests a quarter step after the last's
//              "brackets"   thick open brackets, a smaller one in each, the rows a half step apart
//              "hex"        ringed hexagons with a dot at the heart, a small light dot between each two
//              "groove"     many thin bands flowing across together, crowding and parting
//              "boxes"      rounded squares in rings, one large where four small ones sit in the next cell
//              "zigzag"     zigzag bands with rounded turns, a light line between, each a little after the last
//              "strips"     narrow columns cut into pieces of random lengths
//   data-palette="sunset|seaside|groovy|pastel|tangerine|ember|melon|rust|cocoa|mint|tv|coast|strips" a fixed set of the period's colours (RETRO), the same
//                whatever the theme; "a|b|c|d" the theme's roles (m3.ts's PALETTES); with data-colors="colorful",
//                one of the M3 Design group's bold sets (COLORFUL)
import { COLORFUL, luminance, mirror, PALETTES, roleColour } from './m3';
import { patternScale, source } from './waves';
import { SvgPen, zoomPen, type Pen } from './pen';
import { watchTheme } from '../theme/theme-watch';

export const SIXTIES = ['loops', 'lava', 'liquid', 'clover', 'halfmoons', 'rainbow', 'mesh', 'peel', 'stars', 'weave', 'brackets', 'hex', 'groove', 'boxes', 'zigzag', 'strips'] as const;
export type Sixties = (typeof SIXTIES)[number];
type Palette = readonly [string, string, string, string, string, string];

// The field, then five colours. Our own picks in the period's ranges: burnt oranges and browns, a cream with navy and
// teal, the psychedelic pinks and lilacs, and the soft pastels of the decade's tiles.
export const RETRO: Record<string, Palette> = {
  sunset: ['#4b2311', '#f28c38', '#de5f2a', '#b2382b', '#f5c04d', '#e57b3c'],
  seaside: ['#fbeccb', '#f29a35', '#d9491f', '#10304d', '#2f6d8a', '#e7c27e'],
  groovy: ['#eeaacb', '#f2632a', '#8f80e0', '#d4de91', '#c9692a', '#f0907d'],
  pastel: ['#f4efe9', '#f6ab92', '#e4b35b', '#bdd9d3', '#9faab5', '#f2c6bb'],
  tangerine: ['#fff7ec', '#f29a3a', '#e5772d', '#c4502a', '#f7c25a', '#8a3a1c'],
  ember: ['#f6ede3', '#e8873f', '#e05f3b', '#f2a65a', '#c94a2c', '#f7c27a'],
  melon: ['#fde3b0', '#e8909a', '#e0806a', '#f2a03d', '#e28a52', '#f0b860'],
  rust: ['#f0e7d6', '#e2572c', '#383838', '#c9461f', '#5a5a5a', '#f08a4b'],
  cocoa: ['#4a3428', '#e2612d', '#f0a22a', '#f6ecd8', '#c94f24', '#f5c05a'],
  mint: ['#f5ecdb', '#e2622f', '#f5c242', '#f5ecdb', '#eda06a', '#a9dcc9'],
  tv: ['#f3ecdc', '#f27b2c', '#f3a33c', '#6b2a14', '#f6b04f', '#e86a24'],
  coast: ['#fff6ea', '#1d4673', '#e36459', '#f3a7a1', '#fbd0a6', '#5ea896'],
  strips: ['#fbe8c8', '#6cc0c0', '#7a4a3a', '#e96f53', '#ee8a5f', '#f6cb7c'],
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
// Each kind's own palette when none is asked.
const OWN: Record<Sixties, string> = {
  loops: 'sunset', lava: 'seaside', liquid: 'groovy', clover: 'tangerine', halfmoons: 'sunset', rainbow: 'seaside', mesh: 'seaside', peel: 'pastel',
  stars: 'ember', weave: 'melon', brackets: 'rust', hex: 'cocoa', groove: 'mint', boxes: 'tv', zigzag: 'coast', strips: 'strips',
};

type Colour = (index: number) => string;
type Draw = (c: Pen, w: number, h: number, colour: Colour) => void;
type Point = readonly [number, number];

// Seeded per drawing: the same drawing on every visit.
let random: () => number = Math.random;
const between = (low: number, high: number) => low + random() * (high - low);
const choose = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;

const field = (c: Pen, w: number, h: number, colour: string) => { c.fillStyle = colour; c.fillRect(0, 0, w, h); };
const polygon = (c: Pen, points: readonly Point[], colour: string) => {
  if (points.length < 3) return;
  c.fillStyle = colour;
  c.beginPath();
  c.moveTo(points[0]![0], points[0]![1]);
  for (const [x, y] of points.slice(1)) c.lineTo(x, y);
  c.closePath();
  c.fill();
};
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
/** A four-point star with curved sides, its points r from (x, y). */
function star(c: Pen, x: number, y: number, r: number) {
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y);
  c.quadraticCurveTo(x, y, x, y - r);
  c.closePath();
  c.fill();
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

export const sixtiesScenes: Record<Sixties, () => Draw> = {
  loops: () => (c, w, h, colour) => {
    field(c, w, h, colour(0));
    const r = h / 4.6, gap = r * 0.13, bands = 5, core = r * 0.2, step = (r - core) / bands;
    const pitch = 2 * (r + gap), period = r * 2.3, leg = period * 1.6;
    const order = [1, 2, 3, 4, 5];
    const arches: { cx: number; cy: number; shift: number }[] = [];
    for (let col = -1; col * pitch < w + pitch; col++) {
      const offset = col % 2 ? period / 2 : 0;
      for (let row = -2; row * period < h + period; row++) arches.push({ cx: col * pitch + pitch / 2, cy: row * period + offset, shift: Math.floor(random() * 5) });
    }
    // Top to bottom: each row's heads cover the legs of the row above.
    arches.sort((a, b) => a.cy - b.cy);
    const arch = (cx: number, cy: number, radius: number, fill: string) => {
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(cx - radius, cy + leg);
      c.lineTo(cx - radius, cy);
      c.arc(cx, cy, radius, Math.PI, 2 * Math.PI);
      c.lineTo(cx + radius, cy + leg);
      c.closePath();
      c.fill();
    };
    for (const { cx, cy, shift } of arches) {
      arch(cx, cy, r + gap, colour(0));
      for (let band = 0; band < bands; band++) arch(cx, cy, r - band * step, colour(order[(band + shift) % order.length]!));
      arch(cx, cy, core, colour(0));
    }
  },
  lava: () => (c, w, h, colour) => {
    field(c, w, h, colour(0));
    const d = h / 4.4, period = d * 1.9, narrow = d * 0.07, wide = d * 0.66;
    const first = Math.floor(random() * 4);
    // Out of step by half a period, the next column's bulge sits at this one's neck: the gap between keeps its width.
    const bulge = (y: number, phase: number) => { const v = Math.cos((2 * Math.PI * y) / period + phase); return 0.5 + 0.5 * Math.sign(v) * Math.abs(v) ** 0.7; };
    for (let i = -1; i * d < w + d; i++) {
      const cx = i * d + d / 2, phase = i % 2 ? Math.PI : 0;
      const left: Point[] = [], right: Point[] = [];
      for (let y = -period; y <= h + period; y += 6) {
        const half = (narrow + (wide - narrow) * bulge(y, phase)) / 2;
        left.push([cx - half, y]);
        right.push([cx + half, y]);
      }
      polygon(c, [...left, ...right.reverse()], colour(1 + ((i + 8 + first) % 4)));
    }
  },
  liquid: () => (c, w, h, colour) => {
    const size = Math.hypot(w, h) * 1.2, bands = 12, step = size / bands;
    const waves = Array.from({ length: 3 }, (_, m) => ({ a: step * between(0.6, 1.3) / (m + 1), k: (2 * Math.PI * between(0.6, 1.6) * (m + 1)) / size, p: between(0, 2 * Math.PI), d: between(0.25, 0.6) }));
    const warp = { a: step * between(0.8, 1.4), k: (2 * Math.PI * between(1.2, 2.2)) / size, p: between(0, 2 * Math.PI) };
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(between(-0.6, 0.6));
    c.translate(-size / 2, -size / 2);
    field(c, size, size, colour(1 + (bands % 5)));
    // From the bottom up, each band fills everything above its lower edge, so each shows between two edges.
    for (let j = bands - 1; j >= 0; j--) {
      const edge: Point[] = [];
      for (let t = -size * 0.1; t <= size * 1.1; t += size / 160) {
        const y = (j + 1) * step + waves.reduce((sum, { a, k, p, d }) => sum + a * Math.sin(k * t + p + j * d), 0);
        edge.push([t + warp.a * Math.sin(warp.k * y + warp.p), y]);
      }
      polygon(c, [...edge, [edge.at(-1)![0], -size], [edge[0]![0], -size]], colour(1 + (j % 5)));
    }
    c.restore();
  },
  clover: () => (c, w, h, colour) => {
    field(c, w, h, colour(1));
    const t = h / 5, gap = t * 0.04, s = t - 2 * gap, round = s * 0.62;
    c.fillStyle = colour(0);
    // A flower is two cells by two around its heart; each petal is rounded only at its corner away from the heart,
    // so where four flowers meet, their rounded corners leave a star of the field's colour.
    for (let i = -2; i * t < w + t; i++) for (let j = -2; j * t < h + t; j++) {
      const right = Math.abs(i) % 2 === 1, down = Math.abs(j) % 2 === 1;
      const radii: [number, number, number, number] = [0, 0, 0, 0];
      radii[right ? (down ? 2 : 1) : (down ? 3 : 0)] = round;
      corners(c, i * t + gap, j * t + gap, s, radii);
    }
  },
  halfmoons: () => (c, w, h, colour) => {
    field(c, w, h, colour(0));
    const t = h / 3.4, gap = t * 0.06, r = (t - 2 * gap) / 2;
    const half = (cx: number, cy: number, start: number, fill: string) => {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(cx, cy, r, start, start + Math.PI);
      c.closePath();
      c.fill();
    };
    for (let i = 0; i * t < w + t; i++) for (let j = 0; j * t < h + t; j++) {
      const x = i * t, y = j * t, mid = t / 2;
      const way = choose(['up', 'down', 'left', 'right'] as const);
      const a = colour(1 + Math.floor(random() * 5)), b = colour(1 + Math.floor(random() * 5));
      // Two half-discs in the cell, turned the same way, each on its own half.
      if (way === 'up') { half(x + mid, y + mid - gap / 2, Math.PI, a); half(x + mid, y + t - gap, Math.PI, b); }
      else if (way === 'down') { half(x + mid, y + gap, 0, a); half(x + mid, y + mid + gap / 2, 0, b); }
      else if (way === 'left') { half(x + mid - gap / 2, y + mid, Math.PI / 2, a); half(x + t - gap, y + mid, Math.PI / 2, b); }
      else { half(x + gap, y + mid, -Math.PI / 2, a); half(x + mid + gap / 2, y + mid, -Math.PI / 2, b); }
    }
  },
  rainbow: () => (c, w, h, colour) => {
    field(c, w, h, colour(0));
    const jitter = (v: number) => v + between(-0.03, 0.03);
    const keys: Point[] = [[-0.08, 1.12], [0.1, 0.42], [0.32, 0.3], [0.58, 0.62], [0.76, 0.66], [0.78, 0.12], [0.86, 0.08], [1.08, 0.5]]
      .map(([x, y]) => [jitter(x!) * w, jitter(y!) * h] as Point);
    const line = through(keys, 40);
    const widthAt = (share: number) => h * (0.08 + 0.62 * (1 - share) ** 1.4);
    const normals = line.map((p, i) => {
      const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!;
      const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy) || 1;
      return [-dy / length, dx / length] as Point;
    });
    const order = [3, 4, 5, 2, 1, 3];
    const bands = 5;
    for (let k = 0; k < bands; k++) {
      const outer: Point[] = [], inner: Point[] = [];
      line.forEach((p, i) => {
        const width = widthAt(i / (line.length - 1)), n = normals[i]!;
        const from = -width / 2 + (k * width) / bands, to = from + width / bands + 0.5;
        outer.push([p[0] + n[0] * from, p[1] + n[1] * from]);
        inner.push([p[0] + n[0] * to, p[1] + n[1] * to]);
      });
      polygon(c, [...outer, ...inner.reverse()], colour(order[k]!));
    }
  },
  mesh: () => (c, w, h, colour) => {
    field(c, w, h, colour(0));
    const s = h / 6.5, amount = s * 0.38, line = Math.max(0.7, s * 0.012);
    const [k1, k2, k3, k4] = [between(1.5, 3), between(1.5, 3), between(1.5, 3), between(1.5, 3)].map(v => (2 * Math.PI * v) / Math.max(w, h));
    const [p1, p2, p3, p4] = [between(0, 6), between(0, 6), between(0, 6), between(0, 6)];
    const at = (i: number, j: number): Point => {
      const x = i * s, y = j * s;
      return [x + amount * (Math.sin(k1! * y + p1!) + 0.6 * Math.sin(k2! * x + p2!)), y + amount * (Math.sin(k3! * x + p3!) + 0.6 * Math.sin(k4! * y + p4!))];
    };
    const cols = Math.ceil(w / s) + 2, rows = Math.ceil(h / s) + 2;
    const segment = (a: Point, b: Point) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy) || 1, nx = (-dy / length) * line / 2, ny = (dx / length) * line / 2;
      polygon(c, [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], colour(5));
    };
    for (let i = -1; i <= cols; i++) for (let j = -1; j <= rows; j++) {
      if (i < cols) segment(at(i, j), at(i + 1, j));
      if (j < rows) segment(at(i, j), at(i, j + 1));
    }
    c.fillStyle = colour(2);
    for (let i = -1; i <= cols; i++) for (let j = -1; j <= rows; j++) if (random() > 0.15) { const [x, y] = at(i, j); star(c, x, y, s * 0.16); }
  },
  peel: () => (c, w, h, colour) => peel(c, 0, 0, w, h, h / 3.4, () => colour(1 + Math.floor(random() * 5)), colour(0)),
  stars: () => (c, w, h, colour) => {
    // The peel turned an eighth: its stars stand upright, and the stars along each row and column take turns in two colours.
    const t = h / 3.4 / Math.SQRT2, size = Math.hypot(w, h) + 2 * t;
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(Math.PI / 4);
    peel(c, -size / 2, -size / 2, size, size, t, i => colour(1 + (i % 2)), colour(0));
    c.restore();
  },
  weave: () => (c, w, h, colour) => {
    field(c, w, h, colour(0));
    // Edges a row apart, each a quarter wave after the last: the band between two pinches to nothing once a wave, so
    // each row is a string of leaves. Every other band keeps the field's colour.
    const p = h / 11, phase = Math.PI / 2, a = p / (2 * Math.sin(phase / 2)), period = p * 4.6, k = (2 * Math.PI) / period;
    const edge = (j: number) => { const points: Point[] = []; for (let x = -period; x <= w + period; x += 4) points.push([x, j * p + a * Math.sin(k * x + j * phase)]); return points; };
    const shift = Math.floor(random() * 5);
    for (let j = -4; j * p < h + 3 * p; j += 2) polygon(c, [...edge(j), ...edge(j + 1).reverse()], colour(1 + ((j / 2 + 64 + shift) % 5)));
  },
  brackets: () => (c, w, h, colour) => {
    field(c, w, h, colour(0));
    // Each row's legs stop a gap short of the bars of the row above, which sits a half step aside.
    const u = h / 4.2, r = u * 0.62, s = u * 0.12, g = u * 0.07, pitch = u + g, rise = r + g;
    const bracket = (x: number, y: number, width: number, height: number, fill: string) => {
      c.fillStyle = fill;
      c.fillRect(x, y, s, height);
      c.fillRect(x + width - s, y, s, height);
      c.fillRect(x, y + height - s, width, s);
    };
    for (let j = -1; j * rise < h + rise; j++) {
      const offset = j % 2 ? pitch / 2 : 0;
      for (let i = -1; i * pitch < w + pitch; i++) {
        const x = i * pitch + offset, y = j * rise;
        bracket(x, y, u, r, colour(1));
        bracket(x + s + g, y + r * 0.18, u - 2 * (s + g), r * 0.82 - s - g, colour(2));
      }
    }
  },
  hex: () => (c, w, h, colour) => {
    field(c, w, h, colour(0));
    const R = h / 6.2, gap = R * 0.42, across = Math.sqrt(3) * R + gap, down = (across * Math.sqrt(3)) / 2;
    const hexagon = (x: number, y: number, radius: number, fill: string) => polygon(c, Array.from({ length: 6 }, (_, n) => {
      const angle = Math.PI / 6 + (n * Math.PI) / 3;
      return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)] as Point;
    }), fill);
    const dot = (x: number, y: number, radius: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, radius, 0, 2 * Math.PI); c.fill(); };
    for (let j = -1; j * down < h + down; j++) for (let i = -1; i * across < w + across; i++) {
      const x = i * across + (j % 2 ? across / 2 : 0), y = j * down;
      hexagon(x, y, R, colour(2));
      hexagon(x, y, R * 0.8, colour(1));
      dot(x, y, R * 0.27, colour(0));
      dot(x + across / 2, y, R * 0.11, colour(3));
    }
  },
  groove: () => (c, w, h, colour) => {
    // Bands drawn from the bottom up, each filling all above its lower edge; the edges move together, slowly apart.
    const bands = 20, p = (h * 1.3) / bands, top = -h * 0.15;
    const waves = Array.from({ length: 3 }, (_, m) => ({ a: (p * between(1.2, 2.2)) / (m + 1), k: (2 * Math.PI * between(0.5, 1.2) * (m + 1)) / w, phase: between(0, 2 * Math.PI), drift: between(0.04, 0.12) }));
    field(c, w, h, colour(1));
    for (let j = bands - 1; j >= 0; j--) {
      const edge: Point[] = [];
      for (let x = -8; x <= w + 8; x += 4) edge.push([x, top + (j + 1) * p + waves.reduce((sum, { a, k, phase, drift }) => sum + a * Math.sin(k * x + phase + j * drift), 0)]);
      polygon(c, [...edge, [w + 8, -h], [-8, -h]], colour(1 + (j % 5)));
    }
  },
  boxes: () => (c, w, h, colour) => {
    field(c, w, h, colour(0));
    const cell = h / 3.1, gap = cell * 0.035, shares = [1, 0.8, 0.6, 0.36];
    // Every box and its rings, from the outside in, the last in the field's colour; only the cells that show.
    const boxes: { x: number; y: number; size: number; rings: readonly number[] }[] = [];
    for (let i = 0; i * cell < w; i++) for (let j = 0; j * cell < h; j++) {
      const x = i * cell, y = j * cell;
      if ((i + j) % 2 === 0) boxes.push({ x: x + gap, y: y + gap, size: cell - 2 * gap, rings: [1, 5, 3, 0] });
      else for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const small = cell / 2;
        boxes.push({ x: x + dx * small + gap, y: y + dy * small + gap, size: small - 2 * gap, rings: random() < 0.5 ? [2, 1, 3, 0] : [1, 2, 3, 0] });
      }
    }
    // Ring by ring across the tile: the boxes never overlap, and each colour's run stays together.
    shares.forEach((share, n) => {
      for (const { x, y, size, rings } of boxes) {
        const inner = size * share, at = (size - inner) / 2;
        c.fillStyle = colour(rings[n]!);
        c.beginPath();
        c.roundRect(x + at, y + at, inner, inner, inner * 0.3);
        c.fill();
      }
    });
  },
  zigzag: () => (c, w, h, colour) => {
    field(c, w, h, colour(0));
    // A triangle wave with rounded turns, each edge a little after the last; a band stops half a light line short of
    // each of its edges, measured square to the edge, so the line keeps its width on the slopes.
    const p = h / 9, a = p * 1.3, period = p * 3.6, k = (2 * Math.PI) / period, line = p * 0.16, drift = 0.3;
    const zig = (x: number, j: number) => j * p + a * (2 / Math.PI) * Math.asin(0.96 * Math.sin(k * x + j * drift));
    const edge = (j: number, inset: number) => {
      const points: Point[] = [];
      for (let x = -period; x <= w + period; x += 3) {
        const slope = (zig(x + 0.5, j) - zig(x - 0.5, j)), length = Math.hypot(1, slope);
        points.push([x - (slope / length) * inset, zig(x, j) + inset / length]);
      }
      return points;
    };
    const first = Math.floor(random() * 5);
    for (let j = -3; j * p < h + 3 * p; j++) polygon(c, [...edge(j, line / 2), ...edge(j + 1, -line / 2).reverse()], colour(1 + ((j + 64 + first) % 5)));
  },
  strips: () => (c, w, h, colour) => {
    const width = h / 14;
    for (let i = 0; i * width < w; i++) {
      let y = -between(0, h * 0.4), last = -1;
      while (y < h) {
        const length = h * between(0.08, 0.55);
        let pick = Math.floor(random() * 6);
        if (pick === last) pick = (pick + 1) % 6;
        c.fillStyle = colour(pick);
        c.fillRect(i * width, y, width + 0.5, length + 0.5);
        last = pick;
        y += length;
      }
    }
  },
};

/** The orange peel's grid from (x0, y0): a colour per cell, then a light lens on each edge between two cells, so
 *  what is left of each cell is a four-point star. */
function peel(c: Pen, x0: number, y0: number, w: number, h: number, t: number, cell: (i: number, j: number) => string, light: string) {
  const r = t / Math.SQRT2, q = Math.PI / 4;
  const cols = Math.ceil(w / t) + 1, rows = Math.ceil(h / t) + 1;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { c.fillStyle = cell(i, j); c.fillRect(x0 + i * t, y0 + j * t, t + 0.5, t + 0.5); }
  c.fillStyle = light;
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
    const x = x0 + i * t, y = y0 + j * t;
    c.beginPath();
    c.arc(x - t / 2, y + t / 2, r, -q, q);
    c.arc(x + t / 2, y + t / 2, r, 3 * q, 5 * q);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(x + t / 2, y - t / 2, r, q, 3 * q);
    c.arc(x + t / 2, y + t / 2, r, 5 * q, 7 * q);
    c.closePath();
    c.fill();
  }
}


/** A tile's kind, colours and seed, from its attributes. */
function settings(read: (name: string) => string | undefined) {
  const asked = read('shape') ?? '';
  const scene: Sixties = (SIXTIES as readonly string[]).includes(asked) ? asked as Sixties : 'loops';
  const palette = read('palette') ?? OWN[scene];
  // A bold M3 set stays as it is in both modes; a period palette, the kind's own when none fits, follows the mode.
  const bold = read('colors') === 'colorful' ? COLORFUL[palette] ?? null : null;
  const roles = bold ? null : RETRO[palette] ? null : PALETTES[palette] ?? null;
  const fixed = bold ?? (roles ? null : RETRO[palette] ?? RETRO[OWN[scene]]!);
  return { scene, fixed, retro: !bold && !roles, roles, seed: read('seed') ?? scene, zoom: patternScale(read('scale')) };
}

/**
 * A Sixties pattern as an SVG, for a tile about width × height pixels: the server's drawing of a page's header tile,
 * there at first paint (src/server/pattern-render.ts). Theme colours are CSS variables, so the mode recolours it.
 */
export function sixtiesSvg(read: (name: string) => string | undefined, width: number, height: number): string {
  const { scene, fixed, retro, roles, seed, zoom } = settings(read);
  random = source(seed);
  const pen = new SvgPen(width, height);
  zoomPen(pen, width, height, zoom);
  sixtiesScenes[scene]()(pen, width, height, index => `var(--c${index})`);
  const dark = fixed && retro ? darkPalette(fixed) : null;
  const colours = fixed ? fixed.map((colour, index) => dark ? modeColour(colour, dark[index]!) : colour) : roles!.map(roleColour);
  return pen.svg(colours.map((colour, index) => `--c${index}:${colour}`).join(';'));
}

/**
 * Draws a Sixties pattern on a canvas in the tile: the browser's way, quick however many tiles a page has. Drawn again
 * at its size, and in the theme's colours when they change. Returns a cleanup.
 */
export function drawSixties(tile: HTMLElement, read: (name: string) => string | undefined): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'pattern-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  tile.prepend(canvas);
  const context = canvas.getContext('2d');
  if (!context) return () => canvas.remove();
  const { scene, fixed, retro, roles, seed, zoom } = settings(read);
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
    sixtiesScenes[scene]()(context as unknown as Pen, width, height, index => colours[index] ?? '#888');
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
