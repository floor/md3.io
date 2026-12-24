// The overview heroes' art tile: layered waves drawn in the theme's own colours.
// After the owner's generative-waves sketch (seven waves of four to eight points,
// smoothed, each filled with a gradient), drawn without libraries. Its colours are the
// theme's roles as CSS variables, so a theme or mode change recolours it without a redraw.
//
// Configurable per tile with data attributes (or the options argument):
//   data-waves="7"                      how many waves
//   data-roles="primary,tertiary,…"     the colour roles they are drawn from
//   data-depth="3"                      how many back waves are darkened
//   data-points="4-8"                   points per wave, a range
//   data-amplitude="32-64"              how far a point strays from its line, a range
//   data-seed="md3"                     the drawing's seed (by default the shape's name: one drawing, every visit)
//   data-gradient="on"                  gradients between two roles instead of flat fills (off by default)
//   data-shape="rings"                  waves (diagonal bands), swell (rolling hills), blobs, dunes,
//                                       rings, petals, ribbons or pebbles
// The page address overrides any of them with a hero- prefix: ?hero-shape=blobs&hero-seed=7.
const SVG = 'http://www.w3.org/2000/svg';
const SIZE = 1000;

export const WAVES_SHAPES = ['waves', 'swell', 'blobs', 'dunes', 'rings', 'petals', 'ribbons', 'pebbles'] as const;
export type WavesShape = (typeof WAVES_SHAPES)[number];

export interface WavesOptions {
  shape: WavesShape;
  waves: number;
  roles: readonly string[];
  depth: number;
  points: readonly [number, number];
  amplitude: readonly [number, number];
  seed?: string;
  /** Each layer a gradient between two roles; off, a flat fill of its role. */
  gradient: boolean;
  /** Its scale (patternScale): 1 shows the whole drawing. */
  scale?: number;
}

export const WAVES_DEFAULTS: WavesOptions = {
  shape: 'rings',
  waves: 7,
  // The theme's accents, and their containers.
  roles: ['primary', 'secondary', 'tertiary', 'primary-container', 'secondary-container', 'tertiary-container'],
  depth: 3,
  points: [4, 8],
  amplitude: [32, 64],
  gradient: false,
};

type Point = { x: number; y: number };

/** A seeded random source (mulberry32 over a string hash), or Math.random. */
export function source(seed?: string): () => number {
  if (seed === undefined) return Math.random;
  let state = [...seed].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 2654435761), 2166136261) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const map = (value: number, inMin: number, inMax: number, outMin: number, outMax: number) =>
  outMin + ((value - inMin) / (inMax - inMin)) * (outMax - outMin);
const lerp = (from: number, to: number, t: number) => from * (1 - t) + to * t;

/** A smooth curve through the points: Catmull-Rom segments as cubic Béziers; closed, a loop. */
function spline(points: readonly Point[], closed = false): string {
  const at = (i: number) => closed ? points[(i + points.length) % points.length]! : points[Math.max(0, Math.min(points.length - 1, i))]!;
  let path = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 0; i < (closed ? points.length : points.length - 1); i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    path += ` C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p2.x} ${p2.y}`;
  }
  return closed ? `${path} Z` : path;
}

const role = (name: string) => `var(--mtrl-sys-color-${name})`;
const darker = (color: string) => `color-mix(in srgb, ${color} 45%, ${role('on-surface')})`;


const range = (value: string | undefined, fallback: readonly [number, number], limits: readonly [number, number]): [number, number] => {
  const [min, max] = (value ?? '').split('-').map(Number);
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [...fallback] as [number, number];
  const clamp = (n: number) => Math.min(limits[1], Math.max(limits[0], n));
  return [clamp(min!), clamp(max!)];
};
// The page address can set these, so they are bounded: a shared link cannot make the
// drawing loop run for ever (Infinity) or for minutes (a billion points).
const WAVES_LIMIT = 24, POINTS_LIMITS = [2, 32] as const, AMPLITUDE_LIMITS = [0, 400] as const;

/**
 * A tile's options: its data attributes over the defaults, read any way (a tile's in the browser, with the page
 * address over them to try a look: ?hero-shape=blobs&hero-seed=7&hero-amplitude=60-120; its markup's on the server).
 */
/**
 * A pattern's scale (`data-scale`), `low` to 3, on the drawing's centre. One drawing only zooms in, from 1, so it
 * always fills its tile; a repeating one also zooms out, to 0.2, as its copies fill whatever the tile shows.
 */
export const patternScale = (value: string | undefined, low = 1): number => {
  const number = Number(value);
  return value !== undefined && Number.isFinite(number) ? Math.min(3, Math.max(low, number)) : 1;
};
export function wavesOptionsFrom(read: (name: string) => string | undefined): WavesOptions {
  const [shape, waves, roles, depth, points, amplitude, seed, gradient] = ['shape', 'waves', 'roles', 'depth', 'points', 'amplitude', 'seed', 'gradient'].map(read);
  return {
    shape: (WAVES_SHAPES as readonly string[]).includes(shape ?? '') ? shape as WavesShape : WAVES_DEFAULTS.shape,
    waves: Number.isFinite(Number(waves)) && Number(waves) >= 1 ? Math.min(WAVES_LIMIT, Math.round(Number(waves))) : WAVES_DEFAULTS.waves,
    roles: roles ? roles.split(',').map(name => name.trim()).filter(Boolean) : WAVES_DEFAULTS.roles,
    depth: depth !== undefined && Number.isFinite(Number(depth)) ? Math.min(WAVES_LIMIT, Math.max(0, Number(depth))) : WAVES_DEFAULTS.depth,
    points: range(points, WAVES_DEFAULTS.points, POINTS_LIMITS).map(Math.round) as [number, number],
    amplitude: range(amplitude, WAVES_DEFAULTS.amplitude, AMPLITUDE_LIMITS),
    seed,
    gradient: gradient === undefined ? WAVES_DEFAULTS.gradient : !['off', 'false', 'no', '0', 'none'].includes(gradient.trim().toLowerCase()),
    scale: patternScale(read('scale')),
  };
}

/** One layer's outline, for each shape. Layers go from the back (0) to the front. */
function shapePath(shape: WavesShape, i: number, count: number, steps: number, stray: number, between: (min: number, max: number) => number): string {
  const points: Point[] = [];
  if (shape === 'blobs') {
    // A soft loop around a centre, its radius wandering by the amplitude.
    const centre = { x: between(0, SIZE), y: map(i, 0, count, 0, SIZE) + between(-120, 120) };
    const radius = between(SIZE * 0.22, SIZE * 0.42) * map(i, 0, count, 1.3, 0.8);
    const turns = Math.max(5, steps + 2);
    const rotation = between(0, Math.PI * 2);
    for (let k = 0; k < turns; k++) {
      const angle = rotation + (k / turns) * Math.PI * 2;
      const r = radius + between(-stray, stray) * 2;
      points.push({ x: centre.x + Math.cos(angle) * r, y: centre.y + Math.sin(angle) * r });
    }
    return spline(points, true);
  }
  // A closed loop around a centre: its radius wanders by the amplitude, stretched by aspect.
  const loop = (centre: Point, radius: number, turns: number, rotation: number, aspect = 1, wander = stray) => {
    const loopPoints: Point[] = [];
    for (let k = 0; k < turns; k++) {
      const angle = (k / turns) * Math.PI * 2;
      const r = radius + between(-wander, wander);
      const x = Math.cos(angle) * r * aspect;
      const y = Math.sin(angle) * r;
      loopPoints.push({ x: centre.x + x * Math.cos(rotation) - y * Math.sin(rotation), y: centre.y + x * Math.sin(rotation) + y * Math.cos(rotation) });
    }
    return spline(loopPoints, true);
  };
  if (shape === 'dunes') {
    // Sand dunes: sharp crests where the curve folds, soft hollows between them.
    const level = map(i, 0, count, SIZE * 0.1, SIZE * 0.9);
    const phase = between(0, Math.PI);
    const cycles = between(1, 2);
    const lean = between(-0.35, 0.35);
    const samples = 24;
    for (let step = 0; step <= samples; step++) {
      const t = step / samples;
      const wave = Math.abs(Math.sin(phase + t * Math.PI * cycles));
      points.push({ x: lerp(-SIZE * 0.1, SIZE * 1.1, t) + lean * wave * 120, y: level - (1 - wave) * stray * 3 });
    }
    return `${spline(points)} L ${SIZE * 1.1} ${SIZE * 1.1} L ${-SIZE * 0.1} ${SIZE * 1.1} Z`;
  }
  if (shape === 'rings') {
    // Wobbly rings spreading from a corner, the widest at the back.
    const corner = { x: between(0, 1) < 0.5 ? SIZE * 0.05 : SIZE * 0.95, y: SIZE * 0.95 };
    return loop(corner, map(i, 0, count, SIZE * 1.25, SIZE * 0.18), Math.max(7, steps + 4), between(0, Math.PI * 2), 1, stray * 0.8);
  }
  if (shape === 'petals') {
    // Long petals fanned out from a point near the foot of the tile.
    const root = { x: SIZE * 0.5, y: SIZE * 1.02 };
    const angle = map(i, 0, Math.max(1, count - 1), -Math.PI * 0.92, -Math.PI * 0.08) + between(-0.12, 0.12);
    const length = between(SIZE * 0.55, SIZE * 0.85);
    const centre = { x: root.x + Math.cos(angle) * length * 0.55, y: root.y + Math.sin(angle) * length * 0.55 };
    return loop(centre, length * 0.17, 8, angle, 3.2, stray * 0.6);
  }
  if (shape === 'ribbons') {
    // Thick bands crossing the tile, each along its own long curve.
    const level = map(i, 0, count, SIZE * 0.05, SIZE * 0.95) + between(-60, 60);
    const tilt = between(-260, 260);
    const phase = between(0, Math.PI * 2);
    const thickness = between(40, 110);
    const centreLine: Point[] = [];
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      centreLine.push({ x: lerp(-SIZE * 0.15, SIZE * 1.15, t), y: level + tilt * (t - 0.5) + Math.sin(phase + t * Math.PI * 2) * stray * 1.6 });
    }
    const upper = centreLine.map(point => ({ x: point.x, y: point.y - thickness }));
    const lower = centreLine.map(point => ({ x: point.x, y: point.y + thickness })).reverse();
    return `${spline(upper)} L ${lower[0]!.x} ${lower[0]!.y} ${spline(lower).replace(/^M [^C]+/, '')} Z`;
  }
  if (shape === 'pebbles') {
    // Rounded stones scattered in layers: three to a layer, larger at the back.
    const stones: string[] = [];
    for (let k = 0; k < 3; k++) {
      const radius = map(i, 0, count, SIZE * 0.2, SIZE * 0.07) * between(0.7, 1.3);
      stones.push(loop({ x: between(0, SIZE), y: between(0, SIZE) }, radius, 7, between(0, Math.PI), between(1, 1.5), radius * 0.12));
    }
    return stones.join(' ');
  }
  if (shape === 'swell') {
    // Rolling hills across the tile: a level line, lifted and dropped in long arcs.
    const level = map(i, 0, count, SIZE * 0.08, SIZE * 0.85);
    const phase = between(0, Math.PI * 2);
    const cycles = between(0.6, 1.4);
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const x = lerp(-SIZE * 0.1, SIZE * 1.1, t);
      const y = level + Math.sin(phase + t * Math.PI * 2 * cycles) * stray * 2.4 + between(-stray, stray) * 0.5;
      points.push({ x, y });
    }
    const first = points[0]!;
    const last = points[points.length - 1]!;
    return `${spline(points)} L ${last.x} ${SIZE * 1.1} L ${first.x} ${SIZE * 1.1} Z`;
  }
  // Waves: diagonal bands, as in the sketch.
  const offset = between(-50, 50);
  const start = { x: 0, y: map(i, 0, count, -SIZE / 2, SIZE / 3) + offset };
  const end = { x: SIZE, y: map(i, 0, count, 0, SIZE) + offset };
  for (let step = 0; step <= steps; step++) {
    const t = map(step, 0, steps, 0, 1);
    const edge = step === 0 || step === steps;
    points.push({ x: lerp(start.x, end.x, t) + (edge ? 0 : between(-stray, stray)), y: lerp(start.y, end.y, t) + (edge ? 0 : between(-stray, stray)) });
  }
  return `${spline(points)} L ${end.x} ${SIZE} L ${start.x} ${SIZE} Z`;
}

/** The same still drawing on the server and in the browser, with theme colours left as CSS roles. */
export function wavesMarkup(options: WavesOptions): string {
  const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  // The same drawing on every visit and every page that shows it (the owner, 2026-12-19: "do not generate randomly").
  const random = source(options.seed ?? options.shape);
  const between = (min: number, max: number) => min + random() * (max - min);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;
  const turn = (name: string) => options.roles[(options.roles.indexOf(name) + 1) % options.roles.length]!;
  const background = darker(role(pick(options.roles)));
  let defs = '', paths = '';
  const id = `waves-${Math.floor(random() * 1e9).toString(36)}`;
  for (let i = 0; i < options.waves; i++) {
    const steps = Math.round(between(options.points[0], options.points[1]));
    const stray = between(options.amplitude[0], options.amplitude[1]);
    const d = shapePath(options.shape, i, options.waves, steps, stray, between);
    const accent = pick(options.roles);
    const back = i < options.depth;
    const from = back ? darker(role(accent)) : role(accent);
    const to = back ? darker(role(turn(accent))) : role(turn(accent));
    if (!options.gradient) paths += `<path d="${escape(d)}" style="fill: ${escape(from)}"/>`;
    else {
      defs += `<linearGradient id="${id}-${i}" x1="0.5" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color: ${escape(`color-mix(in srgb, ${from} 60%, white)`)}"/><stop offset="${map(i, 0, options.waves, 0.1, 1)}" style="stop-color: ${escape(to)}"/></linearGradient>`;
      paths += `<path d="${escape(d)}" fill="url(#${id}-${i})"/>`;
    }
  }
  const view = SIZE / (options.scale ?? 1), offset = (SIZE - view) / 2;
  return `<svg xmlns="${SVG}" viewBox="${offset} ${offset} ${view} ${view}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" class="mtrl-pattern__waves"><defs>${defs}</defs><rect width="${SIZE}" height="${SIZE}" style="fill: ${escape(background)}"/>${paths}</svg>`;
}
