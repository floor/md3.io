// The M3 Design group of header patterns (the owner, 2026-12-19, after the headers of Material Design 3's own site,
// m3.material.io): bold, flat compositions, a field and a few strong forms. Each kind is measured off one of those
// headers (its forms' places, sizes and angles as shares of the tile) and drawn our own way, with material's shapes
// (material/core/shapes) where a form is one. Still, like every header pattern, and the same drawing on every visit
// (the owner, 2026-12-19): its small shifts and mirror are seeded by the kind's name; data-seed picks another.
//   data-shape="meet"      two forms taller than the tile, their curved edges almost touching (after Android)
//              "arrows"    rows of arrows: a tall tail, a narrow stem, a tall head (after Flutter)
//              "flow"      a broad band of changing width winding down the middle (after Web)
//              "focus"     one large shape at the centre: a burst with the field's corners cut (after Customizing
//                          Material), or a round form carrying a play mark (after Accessibility)
//              "collage"   seven large shapes side by side, cut by the edges (after Content design)
//              "pods"      tilted capsules, each holding a round seed at one end (after Design tokens)
//              "stroke"    one thick brush gesture, a dot near its end (after Gestures)
//   data-palette="a|b|c|d" the theme's roles for the field and the forms (PALETTES), or
//   data-colors="colorful" with data-palette="violet|chartreuse|coral|pink": a fixed set of bold colours (COLORFUL),
//                          the same whatever the theme
import type { MaterialShapeName } from 'material/core/shapes';
import { traceShape } from './blog-shapes';
import { patternScale, source } from './hero-waves';
import { SvgPen, zoomPen, type Pen } from '../styles/svg-pen';
import { watchTheme } from '../theme/theme-watch';

export const M3_SCENES = ['meet', 'arrows', 'flow', 'focus', 'collage', 'pods', 'stroke', 'nest', 'cluster', 'splash', 'spine', 'bloom', 'valley', 'drop', 'split', 'beads'] as const;
export type M3Scene = (typeof M3_SCENES)[number];
type Palette = readonly [string, string, string, string, string, string];
// field, main form, accent, dark form, and two more for the scenes with many forms (collage). The fixed roles keep
// their tone in light and dark, so a palette's contrasts hold in both; the role after | stands in for a style that
// has no fixed roles (md2).
export const PALETTES: Record<string, Palette> = {
  a: ['on-primary-fixed-variant|primary', 'tertiary-fixed|tertiary-container', 'secondary-fixed|secondary-container', 'on-primary-fixed|on-primary-container', 'tertiary-fixed-dim|tertiary', 'primary-fixed-dim|inverse-primary'],
  b: ['tertiary-fixed|tertiary-container', 'on-primary-fixed-variant|primary', 'primary-fixed-dim|inverse-primary', 'on-tertiary-fixed|on-tertiary-container', 'secondary-fixed-dim|secondary', 'primary-fixed|primary-container'],
  c: ['on-secondary-fixed|inverse-surface', 'primary-fixed|primary-container', 'tertiary-fixed-dim|tertiary', 'primary-fixed-dim|inverse-primary', 'tertiary-fixed|tertiary-container', 'secondary-fixed-dim|secondary'],
  d: ['secondary-fixed|secondary-container', 'on-tertiary-fixed-variant|tertiary', 'primary-fixed-dim|primary-container', 'on-secondary-fixed|on-secondary-container', 'on-primary-fixed-variant|primary', 'tertiary-fixed|tertiary-container'],
};
// The same six places, in bold colours of their own.
export const COLORFUL: Record<string, Palette> = {
  violet: ['#5a54dd', '#f69b3d', '#94f6ff', '#3a3710', '#f06636', '#ad47ef'],
  chartreuse: ['#eef94f', '#80b335', '#f9b347', '#3f3d12', '#5a54dd', '#f088f8'],
  coral: ['#f06636', '#ad47ef', '#74f3fc', '#7a3636', '#3a3710', '#5a54dd'],
  pink: ['#f088f8', '#f9b347', '#5a54dd', '#3a3710', '#eef94f', '#74f3fc'],
  green: ['#46b241', '#bcf94d', '#4865f0', '#5a8726', '#f6bd3f', '#9fcefb'],
  orange: ['#f4702a', '#fbda47', '#4865f0', '#38360b', '#46b241', '#bc6bf1'],
  blue: ['#4865f0', '#77f2fd', '#bcf94d', '#38360b', '#f6bd3f', '#9fcefb'],
};
const FIELD = 0, MAIN = 1, ACCENT = 2, DARK = 3, EXTRA = 4, EXTRA2 = 5;
// A fixed role's mirror tone for a light page: 30 ↔ 90, 10 → 80, 80 → the role itself (40 on a light page).
export const mirror = (name: string) => {
  const [, on, hue, end] = /^(on-)?(\w+)-fixed(-variant|-dim)?$/.exec(name) ?? [];
  if (!hue) return name;
  if (on) return end === '-variant' ? `${hue}-fixed` : `${hue}-fixed-dim`;
  return end === '-dim' ? hue : `on-${hue}-fixed-variant`;
};
// A palette place's colour, as CSS: the fixed role on a dark page, its mirror tone on a light one, chosen by
// --mtrl-pattern-light (1 under data-theme-mode="light", 0 otherwise; site.css), so the drawing follows the mode, a
// playground block's own mode too, with no script. The role after | stands in where the first is not defined.
export const roleColour = (names: string) => {
  const [first, fallback] = names.split('|') as [string, string | undefined];
  const of = (name: string) => `var(--mtrl-sys-color-${name}${fallback ? `, var(--mtrl-sys-color-${fallback})` : ''})`;
  const dark = of(first), light = of(mirror(first));
  return dark === light ? dark : `color-mix(in srgb, ${light} calc(var(--mtrl-pattern-light, 0) * 100%), ${dark})`;
};
// Seeded per drawing (m3Svg sets it): the same drawing on every visit (the owner, 2026-12-19).
let random: () => number = Math.random;
const between = (low: number, high: number) => low + random() * (high - low);
const jitter = (amount: number) => between(-amount, amount);

type Draw = (c: Pen, w: number, h: number, colour: (index: number) => string) => void;
type Point = readonly [number, number];

const shape = (c: Pen, name: MaterialShapeName, x: number, y: number, size: number, angle = 0) => {
  c.save(); c.translate(x, y); c.rotate(angle); c.scale(size, size); traceShape(c, name); c.fill(); c.restore();
};
/** A smooth closed outline through the points (Catmull-Rom, as cubic curves). */
function smooth(c: Pen, points: readonly Point[]) {
  const n = points.length, at = (i: number) => points[(i + n) % n]!;
  c.beginPath(); c.moveTo(...at(0));
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  c.closePath();
}
/** A polygon whose corners are rounded, each with its own radius, concave corners as well as convex ones. */
function rounded(c: Pen, points: readonly Point[], radii: readonly number[]) {
  const n = points.length;
  const toward = (from: Point, to: Point, distance: number): Point => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const d = Math.min(distance, length / 2);
    return [from[0] + (to[0] - from[0]) * d / length, from[1] + (to[1] - from[1]) * d / length];
  };
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = points[i % n]!, prev = points[(i - 1 + n) % n]!, next = points[(i + 1) % n]!, r = radii[i % n]!;
    const a = toward(p, prev, r), b = toward(p, next, r);
    if (i === 0) c.moveTo(...b);
    else { c.lineTo(...a); c.quadraticCurveTo(p[0], p[1], b[0], b[1]); }
  }
  c.closePath();
}
/** A capsule whose two ends differ: the end at -x of radius r1, the end at +x of radius r2. */
function capsule(c: Pen, length: number, r1: number, r2: number) {
  const x1 = -length / 2 + r1, x2 = length / 2 - r2, s = (r1 - r2) / (x2 - x1), k = Math.sqrt(1 - s * s), turn = Math.atan2(k, s);
  c.beginPath();
  c.moveTo(x1 + r1 * s, -r1 * k); c.lineTo(x2 + r2 * s, -r2 * k);
  c.arc(x2, 0, r2, -turn, turn);
  c.lineTo(x1 + r1 * s, r1 * k);
  c.arc(x1, 0, r1, turn, Math.PI * 2 - turn);
  c.closePath();
}
/** Points along a smooth open curve through the given ones (Catmull-Rom), evenly in parameter. */
function along(points: readonly Point[], steps: number): Point[] {
  const out: Point[] = [], n = points.length, at = (i: number) => points[Math.max(0, Math.min(n - 1, i))]!;
  for (let step = 0; step <= steps; step++) {
    const t = step / steps * (n - 1), i = Math.min(n - 2, Math.floor(t)), u = t - i;
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const q = (k: 0 | 1) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u);
    out.push([q(0), q(1)]);
  }
  return out;
}
type Wave = readonly [number, number, number];
/** Points around an ellipse whose radius waves: each wave a count of bumps, a depth (a share of the radius), a phase. */
const wobbly = (cx: number, cy: number, rx: number, ry: number, waves: readonly Wave[], n = 60): Point[] => Array.from({ length: n }, (_, i) => {
  const t = i / n * Math.PI * 2, r = 1 + waves.reduce((sum, [k, depth, phase]) => sum + depth * Math.sin(k * t + phase), 0);
  return [cx + Math.cos(t) * rx * r, cy + Math.sin(t) * ry * r] as Point;
});
/** A superellipse: a rounded square at power 4, an ellipse at 2. */
function squircle(c: Pen, cx: number, cy: number, a: number, b: number, power: number) {
  c.beginPath();
  for (let i = 0; i <= 96; i++) {
    const t = i / 96 * Math.PI * 2, ct = Math.cos(t), st = Math.sin(t);
    const x = cx + a * Math.sign(ct) * Math.abs(ct) ** (2 / power), y = cy + b * Math.sign(st) * Math.abs(st) ** (2 / power);
    if (i) c.lineTo(x, y); else c.moveTo(x, y);
  }
  c.closePath();
}
/** Each scene draws in a unit space: x a share of the width, y of the height; a random draw may mirror it. */
const mirrored = (c: Pen, w: number, flip: boolean) => { if (flip) { c.translate(w, 0); c.scale(-1, 1); } };

// Each scene's choices are made once, at its first draw, so a resize or a theme change draws the same picture.
export const m3Scenes: Record<M3Scene, () => Draw> = {
  meet: () => {
    const flip = random() < 0.5, lean = jitter(0.05);
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(DARK); c.fillRect(0, 0, w, h);
      // The left form's edge reaches 0.57 of the width at mid-height and 0.53 at the top; the right one's, 0.58 and 0.66.
      c.fillStyle = colour(FIELD); c.beginPath(); c.ellipse(w * 0.066, h * (0.45 + lean), w * 0.5, h * 1.18, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = colour(ACCENT); c.beginPath(); c.ellipse(w * 1.033, h * (0.5 - lean), w * 0.45, h * 0.92, 0, 0, Math.PI * 2); c.fill();
      c.restore();
    };
  },
  arrows: () => {
    const flip = random() < 0.5, dx = random(), dy = between(0.08, 0.18);
    // One arrow, pointing to +x, its tail at x = 0, in heights: a tail block, a stem a third as tall, a head.
    const B = 0.28, S = 0.25, L = 0.27, H = 0.65, T = 0.2;
    const outline: Point[] = [[0, -H / 2], [B, -H / 2], [B, -T / 2], [B + S, -T / 2], [B + S, -H / 2], [B + S + L, 0], [B + S, H / 2], [B + S, T / 2], [B, T / 2], [B, H / 2], [0, H / 2]];
    const radii = [0.055, 0.055, 0.045, 0.045, 0.02, 0.035, 0.02, 0.045, 0.045, 0.055, 0.055];
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(FIELD); c.fillRect(0, 0, w, h);
      c.fillStyle = colour(MAIN);
      const period = 0.88 * h, rows = 0.68 * h;
      for (let y = dy * h - rows; y < h + rows; y += rows) for (let x = -period * (1 + dx); x < w + period; x += period) {
        c.save(); c.translate(x, y); c.scale(h, h); rounded(c, outline, radii); c.fill(); c.restore();
      }
      c.restore();
    };
  },
  flow: () => {
    const flip = random() < 0.5, dx = jitter(0.03), dy = jitter(0.02), move = (points: Point[]) => points.map(([x, y]) => [x + dx, y + dy] as Point);
    // Few points, so its edges are long smooth curves: a narrow neck at the top, a shoulder to the right, a hip to the left.
    const band = move([[0.43, -0.12], [0.45, 0.17], [0.37, 0.46], [0.3, 0.66], [0.4, 0.83], [0.48, 1.12],
      [0.65, 1.12], [0.615, 0.8], [0.68, 0.53], [0.745, 0.34], [0.67, 0.2], [0.565, 0.15], [0.545, -0.12]]);
    const corner = move([[0.79, -0.15], [0.775, 0.1], [0.83, 0.255], [0.94, 0.25], [1.15, 0.2], [1.15, -0.15]]);
    const foot = move([[-0.15, 0.7], [0.12, 0.665], [0.235, 0.76], [0.235, 0.95], [0.21, 1.15], [-0.15, 1.15]]);
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(FIELD); c.fillRect(0, 0, w, h);
      c.fillStyle = colour(MAIN);
      for (const form of [band, corner, foot]) { smooth(c, form.map(([x, y]) => [x * w, y * h] as Point)); c.fill(); }
      c.restore();
    };
  },
  focus: () => {
    const flip = random() < 0.5, play = random() < 0.35, angle = between(0, Math.PI), burst: MaterialShapeName = random() < 0.5 ? 'softBurst' : 'verySunny';
    const round = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, r = 0.44 * between(0.98, 1.02); return [Math.cos(a) * r, Math.sin(a) * r] as Point; });
    // The field's outline, its four corners cut by shallow curves.
    const field: Point[] = [[-0.02, 0.2], [0.14, 0.06], [0.32, -0.02], [0.62, -0.03], [0.88, -0.01], [1.02, 0.14], [1.03, 0.5], [1.02, 0.82], [0.8, 1.02], [0.45, 1.03], [0.16, 1.02], [-0.02, 0.9], [-0.03, 0.5]];
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip && !play);
      c.fillStyle = colour(DARK); c.fillRect(0, 0, w, h);
      if (play) {
        c.fillStyle = colour(FIELD); smooth(c, round.map(([x, y]) => [w / 2 + x * h, h * 0.53 + y * h] as Point)); c.fill();
        c.fillStyle = colour(ACCENT); c.save(); c.translate(w / 2 + h * 0.015, h * 0.53); c.scale(h, h);
        rounded(c, [[-0.045, -0.055], [0.055, 0], [-0.045, 0.055]], [0.012, 0.012, 0.012]); c.fill(); c.restore();
      } else {
        c.fillStyle = colour(FIELD); smooth(c, field.map(([x, y]) => [x * w, y * h] as Point)); c.fill();
        c.fillStyle = colour(MAIN); shape(c, burst, w / 2, h / 2, h * 0.74, angle);
      }
      c.restore();
    };
  },
  collage: () => {
    const flip = random() < 0.5;
    // x, y as shares of the width and the height, size as a share of the height, the shape, its colour, its turn.
    const slots: [number, number, number, MaterialShapeName, number, number][] = [
      [0.12, 0.2, 0.58, 'bun', MAIN, -0.5],
      [0.47, 0.3, 0.82, 'cookie4Sided', DARK, 0.35],
      [0.77, 0.05, 0.36, 'gem', EXTRA2, 0],
      [0.96, 0.16, 0.4, 'arch', EXTRA, -Math.PI / 2],
      [0.2, 0.86, 0.78, 'ghostish', EXTRA, Math.PI],
      [0.53, 0.88, 0.52, 'triangle', ACCENT, 0],
      [0.83, 0.74, 0.78, 'clover4Leaf', MAIN, Math.PI / 4],
    ];
    const moved = slots.map(([x, y, size, name, tone, turn]) => [x + jitter(0.01), y + jitter(0.02), size * between(0.84, 0.9), name, tone, turn + jitter(0.1)] as const);
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(FIELD); c.fillRect(0, 0, w, h);
      for (const [x, y, size, name, tone, turn] of moved) { c.fillStyle = colour(tone); shape(c, name, x * w, y * h, size * h, turn); }
      c.restore();
    };
  },
  pods: () => {
    const flip = random() < 0.5;
    // x, y as shares of the width and the height; length and thickness as shares of the height; the tilt.
    const pods = [[0.14, 0.14, 0.62, 0.27, -0.08], [0.5, 0.03, 0.72, 0.3, -0.15], [0.82, 0.1, 0.5, 0.28, -0.6], [0.07, 0.58, 0.55, 0.3, 0.5], [0.32, 0.41, 0.7, 0.33, -0.45],
      [0.63, 0.3, 0.5, 0.27, 0.35], [0.95, 0.36, 0.48, 0.32, 0.1], [0.71, 0.7, 0.9, 0.42, 0.12], [0.38, 0.84, 0.7, 0.32, 0.55], [0.1, 0.95, 0.42, 0.2, -0.15], [0.9, 1.02, 0.5, 0.25, -0.05]]
      .map(([x, y, length, thick, tilt]) => ({ x: x! + jitter(0.008), y: y! + jitter(0.012), length: length! * 0.84, thick: thick! * 0.88 * between(0.97, 1.03), tilt: tilt! + jitter(0.06) }));
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(DARK); c.fillRect(0, 0, w, h);
      for (const pod of pods) {
        const length = pod.length * h, r = pod.thick * h / 2;
        c.save(); c.translate(pod.x * w, pod.y * h); c.rotate(pod.tilt);
        c.fillStyle = colour(FIELD); capsule(c, length, r, r * 0.84); c.fill();
        c.fillStyle = colour(MAIN); c.beginPath(); c.ellipse(-length / 2 + r * 1.08, 0, r * 0.84, r * 0.8, 0.3, 0, Math.PI * 2); c.fill();
        c.restore();
      }
      c.restore();
    };
  },
  stroke: () => {
    const flip = random() < 0.5;
    // The gesture's path, as shares of the width and the height: down to a heavy bottom-left belly, then two peaks.
    const path = ([[0.22, 0.17], [0.17, 0.45], [0.12, 0.8], [0.145, 0.92], [0.21, 0.84], [0.33, 0.55], [0.44, 0.24], [0.475, 0.5], [0.52, 0.72], [0.62, 0.45], [0.68, 0.1]] as Point[])
      .map(([x, y]) => [x + jitter(0.01), y + jitter(0.02)] as Point);
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(FIELD); c.fillRect(0, 0, w, h);
      // A brush: discs along the path, thin at the start, heaviest at the belly, a little thinner to the end.
      c.fillStyle = colour(DARK);
      const points = along(path.map(([x, y]) => [x * w, y * h] as Point), 360);
      points.forEach(([x, y], index) => {
        const t = index / (points.length - 1), width = t < 0.33 ? 0.12 + 0.12 * t / 0.33 : 0.24 - 0.1 * (t - 0.33) / 0.67;
        c.beginPath(); c.arc(x, y, width * h / 2, 0, Math.PI * 2); c.fill();
      });
      c.fillStyle = colour(ACCENT); c.beginPath(); c.arc(w * 0.665, h * 0.35, h * 0.095, 0, Math.PI * 2); c.fill();
      c.restore();
    };
  },
  nest: () => {
    const flip = random() < 0.5, dx = jitter(0.02), dy = jitter(0.02), move = (points: Point[]) => points.map(([x, y]) => [x + dx, y + dy] as Point);
    // A field holding one large rounded form, which holds an egg; a leaf, a dot and a strip with its own blob at the edges.
    const big = move([[-0.15, 0.2], [0, 0.167], [0.2, 0.128], [0.42, 0.104], [0.62, 0.108], [0.765, 0.135], [0.838, 0.28], [0.862, 0.55], [0.845, 0.82], [0.8, 1.2], [-0.15, 1.2]]);
    const leaf = move([[-0.1, 0.3], [0.08, 0.266], [0.19, 0.28], [0.256, 0.36], [0.24, 0.46], [0.15, 0.52], [0.02, 0.535], [-0.1, 0.53]]);
    const strip = move([[0.935, -0.15], [0.93, 0.3], [0.945, 0.6], [0.99, 0.79], [1.15, 0.84], [1.15, -0.15]]);
    const egg = { x: 0.553 + jitter(0.03), y: 0.63 + jitter(0.03) };
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      const at = (points: Point[]) => points.map(([x, y]) => [x * w, y * h] as Point);
      c.fillStyle = colour(FIELD); c.fillRect(0, 0, w, h);
      c.fillStyle = colour(MAIN); smooth(c, at(big)); c.fill();
      c.fillStyle = colour(ACCENT); smooth(c, at(leaf)); c.fill();
      c.fillStyle = colour(EXTRA); c.beginPath(); c.ellipse(egg.x * w, egg.y * h, Math.min(0.21 * w, 0.32 * h), 0.37 * h, 0, 0, Math.PI * 2); c.fill();
      smooth(c, at(strip)); c.fill();
      c.fillStyle = colour(ACCENT); c.beginPath(); c.ellipse(w, h * 0.05, 0.05 * w, 0.17 * h, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = colour(EXTRA2); c.beginPath(); c.arc(0.05 * w, 0.97 * h, 0.11 * h, 0, Math.PI * 2); c.fill();
      c.restore();
    };
  },
  cluster: () => {
    const flip = random() < 0.5;
    // Five shapes overlapping in a loose heap, each its own colour, back to front; x a share of the width, y and size of the height.
    const forms: [MaterialShapeName, number, number, number, number, number][] = [
      ['circle', 0.84, 0.64, 0.58, DARK, 0],
      ['flower', 0.56, 0.6, 0.66, EXTRA, between(0, 0.8)],
      ['cookie4Sided', 0.3, 0.24, 0.62, MAIN, -0.5],
      ['ghostish', 0.24, 0.7, 0.68, EXTRA2, -0.08],
      ['ghostish', 0.71, 0.3, 0.64, ACCENT, Math.PI + 0.12],
    ];
    const moved = forms.map(([name, x, y, size, tone, turn]) => [name, x + jitter(0.02), y + jitter(0.03), size * between(0.94, 1.06), tone, turn + jitter(0.1)] as const);
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(FIELD); c.fillRect(0, 0, w, h);
      for (const [name, x, y, size, tone, turn] of moved) { c.fillStyle = colour(tone); shape(c, name, x * w, y * h, size * h, turn); }
      c.restore();
    };
  },
  splash: () => {
    const flip = random() < 0.5, phase = () => between(0, Math.PI * 2);
    const outer: Wave[] = [[5, 0.06, phase()], [3, 0.035, phase()], [8, 0.02, phase()]];
    const inner: Wave[] = [[4, 0.3, phase()], [3, 0.05, phase()], [7, 0.03, phase()]];
    const corners = [[0, 0, 0.09, 0.24], [0, 0.95, 0.07, 0.3], [0.86, -0.02, 0.06, 0.08], [1, 0.82, 0.09, 0.34]].map(([x, y, rx, ry]) => [x!, y!, rx! * between(0.85, 1.15), ry! * between(0.85, 1.15)]);
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(FIELD); c.fillRect(0, 0, w, h);
      c.fillStyle = colour(ACCENT);
      for (const [x, y, rx, ry] of corners) { c.beginPath(); c.ellipse(x! * w, y! * h, rx! * w, ry! * h, 0, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = colour(EXTRA); smooth(c, wobbly(w * 0.5, h * 0.47, w * 0.39, h * 0.6, outer)); c.fill();
      c.fillStyle = colour(MAIN); smooth(c, wobbly(w * 0.47, h * 0.38, h * 0.42, h * 0.4, inner)); c.fill();
      c.restore();
    };
  },
  spine: () => {
    const flip = random() < 0.5, centre = 0.5 + jitter(0.03);
    // Each side a run of rounded lobes down the tile, the two sides out of step; reach as a share of the height.
    const side = () => {
      const lobes: [number, number, number][] = []; let y = -0.08;
      while (y < 1.05) { const tall = between(0.2, 0.32); lobes.push([y, y + tall, between(0.3, 0.64)]); y += tall + between(0.035, 0.05); }
      return lobes;
    };
    const right = side(), left = side();
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(FIELD); c.fillRect(0, 0, w, h);
      const x0 = centre * w, neck = 0.1 * h, points: Point[] = [[x0 + neck, -0.2 * h]];
      // A lobe is a pill from the spine, its far end a half circle; a narrow round notch at the spine between two.
      const run = (lobes: [number, number, number][], sign: number) => lobes.forEach(([top, bottom, reach], i) => {
        const mid = (top + bottom) / 2 * h, r = Math.abs(bottom - top) / 2 * h, xc = x0 + sign * Math.max(neck + r * 0.3, reach * h - r), a0 = Math.sign(top - bottom) * Math.PI / 2;
        for (let k = 0; k <= 6; k++) { const a = a0 - 2 * a0 * k / 6; points.push([xc + sign * r * Math.cos(a), mid + r * Math.sin(a)]); }
        if (i < lobes.length - 1) points.push([x0 + sign * neck, (bottom + lobes[i + 1]![0]) / 2 * h]);
      });
      run(right, 1);
      points.push([x0 + neck, 1.2 * h], [x0 - neck, 1.2 * h]);
      run([...left].reverse().map(([top, bottom, reach]) => [bottom, top, reach] as [number, number, number]), -1);
      points.push([x0 - neck, -0.2 * h]);
      c.fillStyle = colour(MAIN); smooth(c, points); c.fill();
      c.restore();
    };
  },
  bloom: () => {
    const turn = between(0, Math.PI), name: MaterialShapeName = random() < 0.6 ? 'flower' : random() < 0.5 ? 'clover4Leaf' : 'softBoom';
    return (c, w, h, colour) => {
      c.fillStyle = colour(EXTRA2); c.fillRect(0, 0, w, h);
      c.fillStyle = colour(ACCENT); c.beginPath(); c.ellipse(-0.05 * w, h / 2, 0.2 * w, 0.62 * h, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = colour(FIELD); c.beginPath(); c.ellipse(1.05 * w, h / 2, 0.2 * w, 0.62 * h, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = colour(MAIN); squircle(c, 0.495 * w, h / 2, 0.345 * w, 0.54 * h, 3.4); c.fill();
      c.fillStyle = colour(EXTRA); shape(c, name, 0.495 * w, h / 2, 0.8 * h, turn);
    };
  },
  valley: () => {
    const depth = between(0.82, 0.9), left = between(0.2, 0.3), right = between(0.2, 0.3), lean = jitter(0.06);
    return (c, w, h, colour) => {
      c.fillStyle = colour(MAIN); c.fillRect(0, 0, w, h);
      // The valley: steep sides, a round floor.
      c.fillStyle = colour(DARK); c.beginPath(); c.moveTo(0, left * h);
      c.bezierCurveTo(0.28 * w, (left + 0.42) * h, 0.36 * w, depth * h, 0.5 * w, depth * h);
      c.bezierCurveTo(0.64 * w, depth * h, 0.72 * w, (right + 0.42) * h, w, right * h);
      c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
      // An egg resting in it, its wide end up.
      const rx = 0.37 * h, ry = depth * h / 2 + 0.01 * h, cx = 0.5 * w, cy = depth * h - ry;
      c.fillStyle = colour(EXTRA); c.save(); c.translate(cx, depth * h); c.rotate(lean); c.translate(-cx, -depth * h);
      c.beginPath();
      for (let i = 0; i <= 64; i++) { const t = i / 64 * Math.PI * 2, x = cx + Math.cos(t) * rx * (1 - 0.1 * Math.sin(t)), y = cy + Math.sin(t) * ry; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      c.closePath(); c.fill(); c.restore();
    };
  },
  drop: () => {
    const flip = random() < 0.5, dx = jitter(0.04), lift = jitter(0.04);
    // Two broad shoulders meeting under a thin stem that reaches the top edge.
    const outline = ([[-0.15, 1.2], [-0.05, 0.56], [0.08, 0.42], [0.23, 0.34], [0.36, 0.36], [0.44, 0.42], [0.468, 0.3], [0.478, 0.15], [0.466, -0.15],
      [0.556, -0.15], [0.54, 0.15], [0.55, 0.3], [0.58, 0.42], [0.66, 0.36], [0.78, 0.34], [0.92, 0.42], [1.05, 0.6], [1.15, 1.2]] as Point[])
      .map(([x, y]) => [x + dx * (1 - Math.abs(x - 0.5)), y + (y > 0 && y < 1 ? lift : 0)] as Point);
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(MAIN); c.fillRect(0, 0, w, h);
      c.fillStyle = colour(EXTRA2); smooth(c, outline.map(([x, y]) => [x * w, y * h] as Point)); c.fill();
      c.restore();
    };
  },
  split: () => {
    const flip = random() < 0.5, swell = between(0.95, 1.05);
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      // One half: a tall ellipse cut by the top and the bottom edges, within its half.
      c.fillStyle = colour(MAIN); c.fillRect(0, 0, w / 2, h);
      c.fillStyle = colour(EXTRA); c.beginPath(); c.ellipse(0.25 * w, h / 2, 0.221 * w, 0.6 * h * swell, 0, 0, Math.PI * 2); c.fill();
      // The other: a vase, a broad body between a small knob above and a wider one below.
      c.fillStyle = colour(DARK); c.fillRect(w / 2, 0, w / 2, h);
      const cx = 0.75 * w;
      c.fillStyle = colour(FIELD);
      squircle(c, cx, h / 2, 0.25 * w, 0.405 * h, 2.5); c.fill();
      c.beginPath(); c.arc(cx, 0.03 * h, 0.085 * h, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(cx, 1.07 * h, 0.15 * h, 0, Math.PI * 2); c.fill();
      // Concave necks joining the knobs to the body.
      const neck = (y0: number, y1: number, half: number, flare: number) => {
        c.beginPath(); c.moveTo(cx - half, y0); c.quadraticCurveTo(cx - half, y1, cx - half - flare, y1); c.lineTo(cx + half + flare, y1); c.quadraticCurveTo(cx + half, y1, cx + half, y0); c.closePath(); c.fill();
      };
      neck(0.05 * h, 0.105 * h, 0.06 * h, 0.08 * h);
      neck(0.95 * h, 0.895 * h, 0.11 * h, 0.08 * h);
      c.restore();
    };
  },
  beads: () => {
    const flip = random() < 0.5;
    // Three large lobes, pinched where they meet; sizes in heights, from the left edge.
    const lobes = [[0.11, 0.51, 0.32, 0.4], [0.536, 0.5, 0.256, 0.43], [0.96, 0.5, 0.232, 0.42]].map(([x, y, rx, ry]) => [x! + jitter(0.02), y! + jitter(0.015), rx! * between(0.96, 1.04), ry! * between(0.97, 1.03)]);
    // Then a string of small beads to the far edge, along a thin line.
    const beads: [number, number, number][] = [];
    for (let x = lobes[2]![0]! + lobes[2]![2]! + 0.02, i = 0; i < 40; i++) { const wide = [0.2, 0.08, 0.13, 0.07][i % 4]! * between(0.9, 1.1), tall = [0.13, 0.11, 0.1, 0.13][i % 4]!; beads.push([x + wide / 2, wide, tall]); x += wide + 0.03; }
    return (c, w, h, colour) => {
      c.save(); mirrored(c, w, flip);
      c.fillStyle = colour(FIELD); c.fillRect(0, 0, w, h);
      c.fillStyle = colour(DARK);
      for (const [x, y, rx, ry] of lobes) { c.beginPath(); c.ellipse(x! * h, y! * h, rx! * h, ry! * h, 0, 0, Math.PI * 2); c.fill(); }
      const start = lobes[2]![0]! * h;
      c.fillRect(start, 0.485 * h, w - start, 0.03 * h);
      for (const [x, wide, tall] of beads) {
        if (x * h - wide * h / 2 > w) break;
        const r = Math.min(wide, tall) * h * 0.45;
        rounded(c, [[(x - wide / 2) * h, 0.5 * h - tall * h / 2], [(x + wide / 2) * h, 0.5 * h - tall * h / 2], [(x + wide / 2) * h, 0.5 * h + tall * h / 2], [(x - wide / 2) * h, 0.5 * h + tall * h / 2]], [r, r, r, r]); c.fill();
      }
      c.restore();
    };
  },
};

/** A tile's scene, palette and seed, from its attributes. */
function settings(read: (name: string) => string | undefined) {
  const asked = read('shape') ?? '';
  const scene: M3Scene = (M3_SCENES as readonly string[]).includes(asked) ? asked as M3Scene : 'meet';
  const palette = read('palette') ?? 'a';
  const colorful = read('colors') === 'colorful' ? COLORFUL[palette] ?? COLORFUL.violet! : null;
  return { scene, colorful, roles: PALETTES[palette] ?? PALETTES.a!, seed: read('seed') ?? scene, zoom: patternScale(read('scale')) };
}

/**
 * An M3 Design scene as an SVG, for a tile about width × height pixels: the server's drawing of a page's header tile,
 * there at first paint (src/server/pattern-render.ts). Its colours are CSS variables, so the mode recolours it.
 */
export function m3Svg(read: (name: string) => string | undefined, width: number, height: number): string {
  const { scene, colorful, roles, seed, zoom } = settings(read);
  random = source(seed);
  const draw = m3Scenes[scene]();
  random = source(`${seed}:paint`);
  const pen = new SvgPen(width, height);
  zoomPen(pen, width, height, zoom);
  draw(pen, width, height, index => `var(--c${index})`);
  return pen.svg((colorful ?? roles.map(roleColour)).map((colour, index) => `--c${index}:${colour}`).join(';'));
}

// How light a colour is, 0 to 1, read through the canvas so any CSS colour works.
export const luminance = (context: CanvasRenderingContext2D, colour: string): number => {
  context.fillStyle = '#000';
  context.fillStyle = colour || '#000';
  const hex = /^#([0-9a-f]{6})$/i.exec(context.fillStyle as string)?.[1];
  if (!hex) return 0;
  const [r, g, b] = [0, 2, 4].map(at => parseInt(hex.slice(at, at + 2), 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

/**
 * Draws an M3 Design scene on a canvas in the tile, under whatever it holds: the browser's way, a bitmap, quick
 * however many tiles a page has (a gallery's 145). Drawn again at its size and in the theme's colours when either
 * changes. Returns a cleanup.
 */
export function drawM3(tile: HTMLElement, read: (name: string) => string | undefined): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'blog-shapes';
  canvas.setAttribute('aria-hidden', 'true');
  tile.prepend(canvas);
  const context = canvas.getContext('2d');
  if (!context) return () => canvas.remove();
  const { scene, colorful, roles, seed, zoom } = settings(read);
  random = source(seed);
  const draw = m3Scenes[scene]();
  let size = { width: 0, height: 0 }, colours: string[] = [];
  // The theme's colours, read when the drawing starts and when the theme changes, not on every paint.
  const readColours = () => {
    const style = getComputedStyle(tile);
    const value = (name: string) => style.getPropertyValue(`--mtrl-sys-color-${name}`).trim();
    // The palettes are drawn for a dark page; on a light one each fixed role takes its mirror tone (the SVG's
    // --mtrl-pattern-light does the same in CSS).
    const light = luminance(context, value('surface')) > 0.5;
    const role = (names: string) => names.split('|').map((name, index) => value(index === 0 && light ? mirror(name) : name)).find(Boolean) || '#888';
    colours = colorful ? [...colorful] : roles.map(role);
  };
  const paint = () => {
    const { width, height } = size;
    if (!width || !height) return;
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    random = source(`${seed}:paint`);
    // A canvas's context is a pen: the scenes use only what both have.
    zoomPen(context as unknown as Pen, width, height, zoom);
    draw(context as unknown as Pen, width, height, index => colours[index] ?? '#888');
  };
  // The size from the observer, measured in the browser's own layout pass: reading it here forces no layout.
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
