// The 3D group of header patterns (the owner, 2026-12-19: "3D abstract scenes"): small ray-marched scenes in a studio,
// soft forms on a floor of the field's own colour (a sweep without horizon), one soft key light, the theme's colours,
// drawn once (still, like every header pattern) with WebGL and no library. Each scene's composition (where its forms
// stand, their sizes, turns and colours) is chosen here, in TypeScript, to fill the tile; the shader only draws it.
// One shared WebGL canvas renders each tile in turn, then the picture is copied to the tile's own canvas, so a page with
// many tiles holds one WebGL context. One composition per scene, seeded by its name; data-seed picks another.
//   data-shape="melt"      soft forms melting into one another, their colours blending where they meet
//              "folds"     a cloth of gentle folds, shaded from one colour to the next by height
//              "links"     a chain of interlocking rings over the floor
//              "pillars"   a field of rounded columns of many heights, seen from above
//              "stones"    smooth flat stones lying on the floor
//              "crests"    a landscape of sharp ridges
//              "cookies"   material's scalloped shapes (cookies, clover, flowers), puffed into 3D, floating
//              "pills"     capsules lying, leaning and standing on the floor
//              "arches"    material's arch, solid or open as a gate, standing in a row
//              "stack"     balanced stacks: a block, a disc and a ball
//              "ripple"    a ball over water, each ring around it one colour
//              "blocks"    rounded cubes, some resting, some tumbling above the floor
//              "clouds"    soft clouds floating over the floor, flat underneath
//              "helix"     beads winding across the tile on a helix
//   data-roles="r1,r2,r3"  the theme's roles for the forms (default primary-container, tertiary-container,
//                          secondary-container); the field is surface-container.
//   data-colors="colorful" with data-palette="violet|green|orange|blue|…|black|white": the M3 Design group's bold sets
//                          (hero-m3.ts COLORFUL) and two of black and white, the field as the floor, three of its
//                          colours as the forms, its dark colour as the deep one.
// The 3D Abstract group (hero-3d-sculpt.ts: veils, twist, slices…) is drawn here too, each scene with its own shader.
// Their names differ from the 2D patterns' (rings, blobs, pebbles…), which keep theirs.
import { COLORFUL } from './hero-m3';
import { SCULPTURES, sculpt, sculpture, type Sculpture } from './hero-3d-sculpt';
import { watchTheme } from '../theme/theme-watch';

export const SCENES = ['melt', 'folds', 'links', 'pillars', 'stones', 'crests', 'cookies', 'pills', 'arches', 'stack', 'ripple', 'blocks', 'clouds', 'helix'] as const;
export type Scene = (typeof SCENES)[number];
/** Every 3D pattern: the studio scenes and the sculptures. */
export const THREE_D = [...SCENES, ...SCULPTURES] as const;
export type ThreeD = Scene | Sculpture;
const isSculpture = (name: string): name is Sculpture => (SCULPTURES as readonly string[]).includes(name);
// The colour sets: the M3 Design group's, and two of black and white ([field, main, accent, dark, extra, extra]).
const SETS: Record<string, readonly string[]> = { ...COLORFUL, black: ['#141414', '#f2f2f2', '#c8c8c8', '#050505', '#8a8a8a', '#5c5c5c'], white: ['#e6e6e6', '#ffffff', '#d9d9d9', '#2a2a2a', '#9e9e9e', '#6e6e6e'] };

/** A scene's composition: up to eight forms, each two vec4 (P: where and how big, Q: turns, a shape value, colour). */
export interface Composition { count: number; P: Float32Array; Q: Float32Array; seed: number }

// The camera sees about this much of the floor's width at the forms' depth, for a tile one unit tall.
const HALF_HEIGHT = 1.94;
/** Places a scene's forms for a tile of the given width/height, with the given random source. */
export function compose(scene: ThreeD, aspect: number, random: () => number = Math.random): Composition {
  const P = new Float32Array(32), Q = new Float32Array(32);
  const between = (low: number, high: number) => low + random() * (high - low);
  if (isSculpture(scene)) return { count: sculpt(scene, aspect, between, P, Q), P, Q, seed: between(0, 100) };
  const half = Math.min(HALF_HEIGHT * Math.max(aspect, 1) - 0.7, 5.2);
  const set = (i: number, p: number[], q: number[]) => { P.set(p, i * 4); Q.set(q, i * 4); };
  // n positions across the width, evenly, each moved a little.
  const across = (n: number, spread: number) => { const width = Math.max(spread, 0.6); return Array.from({ length: n }, (_, i) => (n === 1 ? 0 : (i / (n - 1) - 0.5) * 2 * width) + between(-0.25, 0.25) * width / n); };
  const colours = (n: number) => { const start = Math.floor(random() * 3); return Array.from({ length: n }, (_, i) => (start + i) % 3); };
  let count = 0;
  if (scene === 'melt') {
    count = Math.max(5, Math.min(8, Math.round(half * 1.6)));
    const xs = across(count, half - 0.4), tone = colours(count);
    xs.forEach((x, i) => { const r = between(0.5, 0.95); set(i, [x, between(-1 + r * 0.7, 0.55), between(-1.2, 0.6), r], [0, 0, 0, tone[i]!]); });
  } else if (scene === 'links') {
    const R = 0.85, step = 1.55 * R;
    count = Math.max(3, Math.min(6, Math.floor((2 * half - 2 * R) / step) + 1));
    const turn = between(-0.4, 0.4), twist = (random() < 0.5 ? -1 : 1) * between(0.55, 0.8), lift = between(0.15, 0.4), tone = colours(count);
    for (let i = 0; i < count; i++) {
      const k = (i - (count - 1) / 2) * step;
      set(i, [k * Math.cos(turn), lift + between(-0.06, 0.06), -k * Math.sin(turn), R], [twist + (i % 2 ? 0 : Math.PI / 2), turn, 0.23, tone[i]!]);
    }
  } else if (scene === 'stones') {
    count = Math.max(4, Math.min(8, Math.round(half * 1.3)));
    const xs = across(count, half - 0.4), tone = colours(count), back = random() < 0.5 ? 0 : 1;
    xs.forEach((x, i) => { const size = between(0.7, 1.05), flat = between(0.36, 0.52); set(i, [x, -1 + size * flat * 0.97, (i % 2 === back ? -1.3 : 0.7) + between(-0.3, 0.3), size], [between(-0.08, 0.08), between(0, Math.PI), flat, tone[i]!]); });
  } else if (scene === 'cookies') {
    count = Math.max(3, Math.min(6, Math.round(half * 0.95)));
    const xs = across(count, half - 0.6), tone = colours(count);
    const kinds = [0, 1, 2, 3, 4].sort(() => random() - 0.5);
    xs.forEach((x, i) => { const size = between(0.72, 1.0); set(i, [x, Math.max(-1 + size + 0.25, between(-0.15, 0.45)), between(-0.9, 0.5), size], [between(-0.35, 0.2), between(-0.55, 0.55), kinds[i % kinds.length]!, tone[i]!]); });
  } else if (scene === 'pills') {
    count = Math.max(4, Math.min(8, Math.round(half * 1.4)));
    const xs = across(count, half - 0.3), tone = colours(count);
    xs.forEach((x, i) => {
      const r = between(0.26, 0.4), length = between(0.35, 0.8), pose = random();
      const tilt = pose < 0.4 ? Math.PI / 2 : pose < 0.75 ? between(0.45, 0.95) : between(0, 0.12);
      set(i, [x, -1 + r + length * Math.abs(Math.cos(tilt)), between(-1.4, 0.9), length], [tilt, between(-Math.PI, Math.PI), r, tone[i]!]);
    });
  } else if (scene === 'arches') {
    count = Math.max(3, Math.min(7, Math.round(half * 1.1)));
    const xs = across(count, half - 0.6), tone = colours(count), open = random() < 0.5 ? 0 : 1;
    // The shape value: the half width, plus 10 for an open arch (a gate); solid and open alternate.
    xs.forEach((x, i) => set(i, [x, -1, between(-1.6, 0.9), between(1.6, 2.5)], [0, between(-0.55, 0.55), between(0.5, 0.78) + (i % 2 === open ? 10 : 0), tone[i]!]));
  } else if (scene === 'stack') {
    count = Math.max(3, Math.min(5, Math.round(half * 0.8)));
    const xs = across(count, half - 0.7), tone = colours(count);
    xs.forEach((x, i) => set(i, [x, -1, between(-1.4, 0.8), between(1.0, 1.35)], [0, between(0, Math.PI), random(), tone[i]!]));
  } else if (scene === 'blocks') {
    count = Math.max(4, Math.min(8, Math.round(half * 1.4)));
    const xs = across(count, half - 0.4), tone = colours(count);
    xs.forEach((x, i) => {
      const size = between(0.42, 0.68), resting = random() < 0.45;
      set(i, [x, resting ? -1 + size : between(-0.1, 0.9), between(-1.5, 0.8), size], [resting ? 0 : between(-0.9, 0.9), between(0, Math.PI), resting ? 0 : between(-0.7, 0.7), tone[i]!]);
    });
  } else if (scene === 'clouds') {
    count = Math.max(2, Math.min(5, Math.round(half * 0.7)));
    const xs = across(count, half - 1.2), tone = colours(count);
    xs.forEach((x, i) => set(i, [x, between(-0.35, 0.35), between(-1.6, 0.6), between(0.85, 1.15)], [0, between(-0.4, 0.4), random(), tone[i]!]));
  } else if (scene === 'helix') {
    // One helix: where it starts, the step between beads, its radius, a bead's; its phase, turn per bead, beads, first colour.
    const step = 0.4, n = Math.min(20, Math.floor(2 * (half - 0.3) / step) + 1);
    set(0, [-(n - 1) * step / 2, step, between(0.55, 0.75), between(0.26, 0.33)], [between(0, 6.28), between(0.45, 0.65), n, Math.floor(random() * 3)]);
    count = 1;
  } else if (scene === 'ripple') {
    // The ball (its centre and radius), and the water: the rings' phase, frequency and height.
    set(0, [between(-0.6, 0.6), 0.15, between(-0.5, 0.5), between(0.5, 0.65)], [between(0, 6.28), between(2.2, 2.8), between(0.12, 0.17), 0]);
    count = 1;
  } else {
    // folds, crests, pillars: one set of phases
    set(0, [between(0, 6.28), between(0, 6.28), between(0, 6.28), between(0, 6.28)], [0, 0, 0, 0]);
    count = 1;
  }
  return { count, P, Q, seed: between(0, 100) };
}

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
// Lit in linear colour (the colours come in linear), turned back to sRGB at the end; four samples a pixel.
export const FRAGMENT = `precision highp float;
uniform vec2 res; uniform int scene; uniform int count; uniform float seed;
uniform vec4 P[8]; uniform vec4 Q[8];
uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform vec3 bg;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float hash(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
vec3 tint(float i) { return i < 0.5 ? c1 : i < 1.5 ? c2 : c3; }
bool field() { return scene == 1 || scene == 5; }
// Crests: the ridges run across the view, one at each multiple of pi.
float ridge(vec2 v) { return v.y * 1.4 + 0.45 * sin(v.x * 0.6 + P[0].y) + P[0].x; }
float height(vec2 v) {
  vec4 a = P[0];
  if (scene == 1) return 0.28 * sin(v.x * 2.2 + 1.2 * sin(v.y * 0.9 + a.y) + a.x) + 0.1 * sin(v.x * 0.9 - v.y * 1.6 + a.z);
  return (0.6 + 0.35 * sin(v.x * 0.7 + v.y * 1.3 + a.z)) * pow(1.0 - abs(sin(ridge(v))), 1.4);
}
float rbox(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float torus(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }
float ellipsoid(vec3 p, vec3 r) { float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float capsule(vec3 p, float l, float r) { p.y -= clamp(p.y, -l, l); return length(p) - r; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float box2(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float cylinder(vec3 p, float r, float h) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
// Material's arch, standing on y = 0, a slab: straight sides, a round top; open (a gate) when the value is over 5.
float arch(vec3 q, float tall, float value) {
  bool open = value > 5.0; float w = open ? value - 10.0 : value, body = tall - w;
  float d = min(box2(q.xy - vec2(0.0, body * 0.5), vec2(w, body * 0.5)), length(q.xy - vec2(0.0, body)) - w);
  if (open) { float wi = w * 0.5; d = max(d, -min(box2(q.xy - vec2(0.0, body * 0.5 - 0.5), vec2(wi, body * 0.5 + 0.5)), length(q.xy - vec2(0.0, body)) - wi)); }
  vec2 e = vec2(d + 0.06, abs(q.z) - 0.24);
  return min(max(e.x, e.y), 0.0) + length(max(e, 0.0)) - 0.06;
}
// A cloud a unit across: five balls melted together, cut flat underneath.
float cloud(vec3 q, float v) {
  float d = length(q - vec3(-0.85, 0.0, 0.0)) - 0.5;
  d = smin(d, length(q - vec3(-0.3, 0.3 + 0.15 * v, 0.0)) - 0.68, 0.3);
  d = smin(d, length(q - vec3(0.38, 0.22 - 0.1 * v, 0.05)) - 0.6, 0.3);
  d = smin(d, length(q - vec3(0.95, -0.02, 0.0)) - 0.45, 0.3);
  d = smin(d, length(q - vec3(0.05, -0.05, 0.3)) - 0.55, 0.3);
  return smax(d, -q.y - 0.3, 0.12);
}
// A scalloped disc facing the camera, puffed: n lobes of depth a (material's cookies, clover, flowers).
float cookie(vec3 p, float size, float kind) {
  float n = kind < 0.5 ? 9.0 : kind < 1.5 ? 12.0 : kind < 2.5 ? 4.0 : kind < 3.5 ? 8.0 : 6.0;
  float a = kind < 0.5 ? 0.075 : kind < 1.5 ? 0.05 : kind < 2.5 ? 0.2 : kind < 3.5 ? 0.11 : 0.09;
  float r = 0.17 * size, h = 0.08 * size;
  float d2 = (length(p.xy) - (size - r) * (1.0 + a * cos(n * atan(p.y, p.x)))) / (1.0 + a * n * 0.75);
  vec2 w = vec2(d2, abs(p.z) - h);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - r;
}
vec3 local(vec3 p, vec4 a, vec4 b) { vec3 q = p - a.xyz; q.xz *= rot(b.y); q.yz *= rot(b.x); return q; }
// x: the distance, y: -1 for the floor, else the form's colour index.
vec2 map(vec3 p) {
  if (field()) return vec2((p.y + 0.6 - height(p.xz)) * (scene == 5 ? 0.4 : 0.5), 0.0);
  if (scene == 10) {
    vec4 a = P[0], b = Q[0];
    float r = length(p.xz - a.xz), u = b.y * r - b.x;
    float sea = (p.y + 0.6 - b.z * sin(u) * exp(-0.12 * r)) * 0.5, ball = length(p - a.xyz) - a.w;
    return ball < sea ? vec2(ball, 0.0) : vec2(sea, 1.0 + mod(floor(u / 3.14159), 2.0));
  }
  float ground = p.y + 1.0;
  if (scene == 3) {
    vec2 home = floor(p.xz / 0.9 + 0.5), side = vec2(p.x < home.x * 0.9 ? -1.0 : 1.0, p.z < home.y * 0.9 ? -1.0 : 1.0);
    vec2 best = vec2(ground, -1.0);
    for (int k = 0; k < 4; k++) {
      vec2 cell = home + vec2(mod(float(k), 2.0), floor(float(k) / 2.0)) * side;
      float h = 0.3 + hash(cell) * 1.6;
      float d = rbox(vec3(p.x - cell.x * 0.9, p.y - h * 0.5 + 1.0, p.z - cell.y * 0.9), vec3(0.24, h * 0.5, 0.24), 0.1);
      if (d < best.x) best = vec2(d, floor(hash(cell + 7.0) * 3.0));
    }
    return best;
  }
  vec2 best = vec2(ground, -1.0); float melt = 1e3;
  if (scene == 13) {
    vec4 a = P[0], b = Q[0];
    for (int i = 0; i < 20; i++) {
      if (float(i) >= b.z) break;
      float angle = b.x + float(i) * b.y;
      float s = length(p - vec3(a.x + float(i) * a.y, 0.1 + a.z * sin(angle), a.z * cos(angle))) - a.w;
      if (s < best.x) best = vec2(s, mod(b.w + float(i), 3.0));
    }
    return best;
  }
  for (int i = 0; i < 8; i++) {
    if (i >= count) break;
    vec4 a = P[i], b = Q[i];
    if (scene == 0) { melt = smin(melt, length(p - a.xyz) - a.w, 0.6); continue; }
    vec3 q = local(p, a, b);
    if (scene == 9) {
      float s = a.w, v = b.z;
      float r1 = 0.5 * s * (0.85 + 0.3 * fract(v * 3.1)), h1 = 0.3 * s;
      float d1 = rbox(q - vec3(0.0, h1, 0.0), vec3(r1, h1, r1) - 0.1 * s, 0.1 * s);
      float y2 = 2.0 * h1, r2 = 0.46 * s * (0.85 + 0.3 * fract(v * 7.3)), h2 = 0.16 * s;
      float d2 = cylinder(q - vec3(0.0, y2 + h2, 0.0), r2 - 0.06 * s, h2 - 0.06 * s) - 0.06 * s;
      float r3 = 0.36 * s * (0.85 + 0.3 * fract(v * 5.7));
      float d3 = length(q - vec3(0.0, y2 + 2.0 * h2 + r3, 0.0)) - r3;
      if (d1 < best.x) best = vec2(d1, mod(b.w, 3.0));
      if (d2 < best.x) best = vec2(d2, mod(b.w + 1.0, 3.0));
      if (d3 < best.x) best = vec2(d3, mod(b.w + 2.0, 3.0));
      continue;
    }
    if (scene == 11) q.xy *= rot(b.z);
    float s = scene == 2 ? torus(q, a.w, b.z) : scene == 4 ? ellipsoid(q, a.w * vec3(1.0, b.z, 0.72)) : scene == 6 ? cookie(q, a.w, b.z)
      : scene == 7 ? capsule(q, a.w, b.z) : scene == 8 ? arch(q, a.w, b.z) : scene == 11 ? rbox(q, vec3(a.w * 0.82), a.w * 0.18) : cloud(q / a.w, b.z) * a.w;
    if (s < best.x) best = vec2(s, b.w);
  }
  if (scene == 0 && melt < best.x) best = vec2(melt, 0.0);
  return best;
}
vec3 albedo(vec3 p, float id) {
  if (id < -0.5) return bg;
  if (scene == 1) return mix(c2, c1, smoothstep(-0.5, 0.2, height(p.xz)));
  if (scene == 5) return tint(mod(floor(ridge(p.xz) / 3.14159 + 0.5), 3.0));
  if (scene != 0) return tint(id);
  vec3 sum = vec3(0.0); float total = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= count) break;
    float w = exp(-5.0 * max(length(p - P[i].xyz) - P[i].w, 0.0));
    sum += tint(Q[i].w) * w; total += w;
  }
  return sum / total;
}
vec3 normal(vec3 p) { vec2 e = vec2(0.0015, -0.0015); return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x); }
float shadow(vec3 ro, vec3 rd) { float r = 1.0, t = 0.02; for (int i = 0; i < 48; i++) { float h = map(ro + rd * t).x; r = min(r, 6.0 * h / t); t += clamp(h, 0.02, 0.35); if (r < 0.002 || t > 10.0) break; } return clamp(r, 0.0, 1.0); }
float occlusion(vec3 p, vec3 n) { float o = 0.0, w = 1.0; for (int i = 1; i <= 5; i++) { float h = 0.06 * float(i); o += (h - map(p + n * h).x) * w; w *= 0.7; } return clamp(1.0 - 2.2 * o, 0.0, 1.0); }
// A key light from the upper left, the sky, a fill from the right; scaled so an open floor is exactly the field's colour.
vec3 light(vec3 p, vec3 n, vec3 rd, vec3 base, float id) {
  vec3 l = scene == 1 ? normalize(vec3(-0.8, 0.45, 0.35)) : scene == 5 ? normalize(vec3(-0.5, 0.55, 0.65)) : normalize(vec3(-0.55, 0.75, 0.45)), f = normalize(vec3(0.7, 0.2, 0.6));
  float key = clamp(dot(n, l), 0.0, 1.0) * shadow(p + n * (field() ? 0.04 : 0.004), l);
  float ao = occlusion(p, n);
  float amount = key + 0.55 * (0.6 + 0.4 * n.y) * ao + 0.2 * clamp(dot(n, f), 0.0, 1.0) * ao;
  vec3 col = base * amount / (l.y + 0.55 + 0.2 * f.y);
  if (scene == 1) col += 0.12 * pow(max(dot(reflect(-l, n), -rd), 0.0), 10.0) * key;
  if (id > -0.5 && !field()) {
    col += base * 0.25 * pow(clamp(1.0 + dot(n, rd), 0.0, 1.0), 3.0) * ao;
    col += 0.1 * pow(max(dot(reflect(-l, n), -rd), 0.0), 40.0) * key;
  }
  return col;
}
void main() {
  vec3 ro = vec3(0.0, 1.5, 8.0), ta = vec3(0.0, -0.35, 0.0); float zoom = 2.1;
  if (scene == 1) { ro = vec3(0.0, 4.2, 3.0); ta = vec3(0.0, -0.6, -0.8); zoom = 1.4; }
  if (scene == 5) { ro = vec3(0.0, 1.7, 6.0); ta = vec3(0.0, -0.2, -2.0); zoom = 1.9; }
  if (scene == 3) { ro = vec3(4.0, 5.0, 6.5); ta = vec3(0.0, -0.8, 0.0); zoom = 2.2; }
  if (scene == 10) { ro = vec3(0.0, 3.4, 7.5); ta = vec3(0.0, -0.6, 0.0); zoom = 1.9; }
  vec3 f = normalize(ta - ro), r = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(r, f);
  vec3 total = vec3(0.0);
  for (int j = 0; j < 4; j++) {
    vec2 o = vec2(mod(float(j), 2.0), floor(float(j) / 2.0)) * 0.5 - 0.25;
    vec2 uv = (gl_FragCoord.xy + o - 0.5 * res) / res.y;
    vec3 rd = normalize(f * zoom + uv.x * r + uv.y * u);
    float t = 0.0; vec2 hit = vec2(1.0, -1.0);
    for (int i = 0; i < 256; i++) { hit = map(ro + rd * t); if (abs(hit.x) < 0.0008 * t || t > 24.0) break; t += hit.x; }
    vec3 col = bg;
    if (t < 24.0) {
      vec3 p = ro + rd * t;
      col = light(p, normal(p), rd, albedo(p, hit.y), hit.y);
      if (scene == 5) col = mix(col, bg, smoothstep(3.0, 18.0, t));
      if (scene == 10) col = mix(col, bg, smoothstep(9.0, 22.0, t));
    }
    total += col;
  }
  gl_FragColor = vec4(pow(total / 4.0, vec3(1.0 / 2.2)), 1.0);
}`;

// One WebGL context for every tile; one program for the studio scenes, one per sculpture, each built when first asked.
let shared: { canvas: HTMLCanvasElement; gl: WebGLRenderingContext; programs: Map<string, WebGLProgram | null> } | null | undefined;
function renderer() {
  if (shared !== undefined) return shared;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) return (shared = null);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return (shared = { canvas, gl, programs: new Map() });
}
function program(r: NonNullable<typeof shared>, scene: ThreeD): WebGLProgram | null {
  const key = isSculpture(scene) ? scene : 'studio';
  if (r.programs.has(key)) return r.programs.get(key)!;
  const { gl } = r;
  const compile = (type: number, source: string) => { const shader = gl.createShader(type)!; gl.shaderSource(shader, source); gl.compileShader(shader); return shader; };
  let built: WebGLProgram | null = gl.createProgram()!;
  gl.attachShader(built, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(built, compile(gl.FRAGMENT_SHADER, isSculpture(scene) ? sculpture(scene) : FRAGMENT));
  gl.bindAttribLocation(built, 0, 'p');
  gl.linkProgram(built);
  if (!gl.getProgramParameter(built, gl.LINK_STATUS)) { console.error(`hero-3d: the ${key} shader did not build`, gl.getProgramInfoLog(built)); built = null; }
  r.programs.set(key, built);
  return built;
}

// One tile drawn a frame, so a page of many tiles does not stall.
const waiting: (() => void)[] = [];
const later = (paint: () => void) => {
  if (waiting.push(paint) > 1) return;
  const next = () => { waiting.shift()?.(); if (waiting.length) requestAnimationFrame(next); };
  requestAnimationFrame(next);
};
// A seeded random source (mulberry32), for data-seed.
const seeded = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Draws a 3D scene in the tile, under whatever it holds. Returns a cleanup. */
export function drawScene(tile: HTMLElement, scene: ThreeD): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'blog-shapes';
  canvas.setAttribute('aria-hidden', 'true');
  tile.prepend(canvas);
  // The same drawing on every visit (the owner, 2026-12-19): the scene's name is the seed when the tile names none.
  const random = seeded([...(tile.dataset.seed ?? scene)].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) | 0, 7));
  const query = new URLSearchParams(location.search);
  const roles = (query.get('hero-roles') ?? tile.dataset.roles ?? 'primary-container,tertiary-container,secondary-container').split(',');
  // A bold set: its field as the floor; its main, accent and first extra colours as the forms; its dark one as the deep.
  const set = (query.get('hero-colors') ?? tile.dataset.colors) === 'colorful' ? SETS[query.get('hero-palette') ?? tile.dataset.palette ?? 'violet'] ?? SETS.violet! : null;
  // A colour as linear RGB, read through a 2D context so any CSS colour form works.
  const linear = (context: CanvasRenderingContext2D, value: string): number[] => {
    context.fillStyle = '#888'; context.fillStyle = value;
    const text = String(context.fillStyle);
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(text);
    const srgb = m ? [1, 2, 3].map(i => parseInt(m[i]!, 16) / 255) : (text.match(/[\d.]+/g)?.slice(0, 3).map(n => Number(n) / 255) ?? [0.5, 0.5, 0.5]);
    return srgb.map(c => c ** 2.2);
  };
  let composition: Composition | null = null;
  let drawn = '';
  const paint = () => {
    const { width, height } = tile.getBoundingClientRect();
    const target = canvas.getContext('2d');
    const r = renderer(), built = r && program(r, scene);
    if (!width || !height || !target || !r || !built) return;
    composition ??= compose(scene, width / height, random);
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
    const style = getComputedStyle(tile);
    // A role, or the first of several (a|b) the theme defines.
    const colour = (role: string) => linear(target, role.split('|').map(name => style.getPropertyValue(`--mtrl-sys-color-${name}`).trim()).find(Boolean) || '#888');
    const forms = set ? [set[1]!, set[2]!, set[4]!].map(value => linear(target, value)) : [0, 1, 2].map(index => colour(roles[index % roles.length]!));
    const { gl } = r;
    gl.useProgram(built);
    const at = (name: string) => gl.getUniformLocation(built, name);
    r.canvas.width = canvas.width; r.canvas.height = canvas.height;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at('res'), canvas.width, canvas.height);
    gl.uniform1i(at('scene'), (SCENES as readonly string[]).indexOf(scene));
    gl.uniform1i(at('count'), composition.count);
    gl.uniform1f(at('seed'), composition.seed);
    gl.uniform4fv(at('P'), composition.P);
    gl.uniform4fv(at('Q'), composition.Q);
    (['c1', 'c2', 'c3'] as const).forEach((name, index) => gl.uniform3fv(at(name), forms[index]!));
    gl.uniform3fv(at('c4'), set ? linear(target, set[3]!) : colour('on-primary-fixed-variant|primary'));
    gl.uniform3fv(at('bg'), set ? linear(target, set[0]!) : colour('surface-container'));
    // In bands of 96 rows, each flushed, so a slow GPU never runs one long job on a heavy scene.
    gl.enable(gl.SCISSOR_TEST);
    for (let y = 0; y < canvas.height; y += 96) { gl.scissor(0, y, canvas.width, Math.min(96, canvas.height - y)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
    gl.disable(gl.SCISSOR_TEST);
    target.drawImage(r.canvas, 0, 0);
  };
  let alive = true, near = false;
  const ask = () => { if (near) later(() => { if (alive) paint(); }); };
  // A tile is drawn once it comes near the view: a page of many tiles draws what is seen first.
  const view = new IntersectionObserver(entries => { if (!near && entries.some(entry => entry.isIntersecting)) { near = true; ask(); } }, { rootMargin: '300px' });
  view.observe(tile);
  // The observer's first call, on observe, draws the tile the first time.
  const resize = new ResizeObserver(() => { const { width, height } = tile.getBoundingClientRect(); const key = `${Math.round(width)}x${Math.round(height)}`; if (key !== drawn) { drawn = key; ask(); } });
  resize.observe(tile);
  // The theme, its colour, style, contrast or mode changed: its colours again.
  const unwatch = watchTheme(tile, ask);
  return () => { alive = false; view.disconnect(); resize.disconnect(); unwatch(); canvas.remove(); };
}
