// The 3D Abstract group of header patterns (the owner, 2026-12-19: "we will do much better"): full-bleed abstract
// forms in the style of studio 3D renders: translucent veils, a vortex of slats, a sliced block, banded tubes, a woven
// lattice, folded frills, layered strata, paper craft, an opal, chrome folds, raised stripes, marble, a relief. Our own
// drawings in those styles, not copies. Each is its own small fragment shader (HEAD + its map + MARCH + its pixel +
// TAIL), built when its first tile comes near the view; the 3D Forms (hero-3d.ts) keep their shared shader.
// Colours: c1, c2, c3 the forms, c4 the deep colour (shadows, cores, the dark side), bg the field; all linear.
// A scene may set FIELD (how much its distances are scaled down: shadows and occlusion measure in true units) and
// SAMPLES (2 or 4 a pixel) before MARCH.

export const SCULPTURES = ['veils', 'twist', 'slices', 'tubes', 'lattice', 'frills', 'strata', 'paper', 'opal', 'chrome', 'stripes', 'marble', 'relief'] as const;
export type Sculpture = (typeof SCULPTURES)[number];

const HEAD = `precision highp float;
uniform vec2 res; uniform int count; uniform float seed;
uniform vec4 P[8]; uniform vec4 Q[8];
uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform vec3 c4; uniform vec3 bg;
const float PI = 3.14159265;
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float hash2(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7)) + seed) * 43758.5453); }
float noise(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y); }
// Two octaves: a smooth field for long flowing lines.
float flow(vec2 v) { return noise(v) + 0.5 * noise(v * 2.1 + 7.0); }
float fbm(vec2 x) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(x); x = rot(0.6) * x * 2.03 + 3.1; a *= 0.5; } return v; }
// The forms' colours along t in [0, 1]: c1, c2, then c3.
vec3 ramp(float t) { t = clamp(t, 0.0, 1.0) * 2.0; return t < 1.0 ? mix(c1, c2, t) : mix(c2, c3, t - 1.0); }
// The field: a soft gradient, lighter towards the key light (upper left), a touch of the deep colour at the lower right.
vec3 backdrop(vec2 uv) { float g = clamp(0.5 + 0.8 * (uv.y - 0.4 * uv.x), 0.0, 1.0); return mix(mix(bg, c4, 0.1), mix(bg, vec3(1.0), 0.08), g); }
// A two-tone field: a touch of the second form colour on the left, of the third on the right.
vec3 duo(vec2 uv) { return mix(mix(bg, c2, 0.28), mix(bg, c3, 0.28), smoothstep(-0.9, 0.9, uv.x)) * (0.94 + 0.12 * uv.y); }
// A studio seen in a mirror: the forms' colours above, the deep one below, a soft box and a thin bright horizon.
vec3 env(vec3 r) {
  vec3 col = mix(c4 * 0.5, c3, smoothstep(-0.6, -0.05, r.y));
  col = mix(col, c2, smoothstep(-0.05, 0.05, r.y));
  col = mix(col, c1, smoothstep(0.2, 0.7, r.y));
  col += 1.4 * smoothstep(0.86, 0.97, dot(r, normalize(vec3(-0.5, 0.65, 0.55))));
  col += 0.9 * smoothstep(0.03, 0.0, abs(r.y - 0.12));
  return col + 0.6 * smoothstep(0.04, 0.0, abs(r.x * 0.8 + r.y - 0.9));
}
vec3 view(vec3 ro, vec3 ta, vec2 uv, float zoom) { vec3 f = normalize(ta - ro), r = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(r, f); return normalize(f * zoom + uv.x * r + uv.y * u); }
`;

const MARCH = `
#ifndef FIELD
#define FIELD 1.0
#endif
vec3 normal(vec3 p) { vec2 e = vec2(0.001, -0.001); return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x); }
float occlusion(vec3 p, vec3 n, float s) { float o = 0.0, w = 1.0; for (int i = 1; i <= 5; i++) { float h = s * float(i); o += max(h - map(p + n * h).x / FIELD, 0.0) * w; w *= 0.7; } return clamp(1.0 - 0.5 * o / s, 0.0, 1.0); }
float shadow(vec3 ro, vec3 rd, float k) { float r = 1.0, t = 0.02; for (int i = 0; i < 48; i++) { float h = map(ro + rd * t).x / FIELD; r = min(r, k * h / t); t += clamp(h, 0.02, 0.3); if (r < 0.002 || t > 8.0) break; } return clamp(r, 0.0, 1.0); }
`;

// SAMPLES a pixel (four, or two on the diagonal for the heavy scenes), lit in linear colour, back to sRGB at the end.
const TAIL = `
#ifndef SAMPLES
#define SAMPLES 4
#endif
void main() {
  vec3 total = vec3(0.0);
  for (int j = 0; j < SAMPLES; j++) {
    vec2 o = SAMPLES == 4 ? vec2(mod(float(j), 2.0), floor(float(j) / 2.0)) * 0.5 - 0.25 : vec2(float(j) * 0.5 - 0.25);
    total += pixel((gl_FragCoord.xy + o - 0.5 * res) / res.y);
  }
  gl_FragColor = vec4(pow(total / float(SAMPLES), vec3(1.0 / 2.2)), 1.0);
}`;

// A height field (relief, marble, stripes, chrome): the scene's height(vec2), marched with its FIELD.
const TERRAIN = `
vec2 map(vec3 p) { return vec2((p.y - height(p.xz)) * FIELD, 0.0); }`;

const SCENE: Record<Sculpture, { map: string; pixel: string }> = {
  // Translucent ribbons fanned around an axis leaning at the left, bending as they go; a ray goes through each sheet
  // it meets, front to back; each sheet deeper in colour away from its edge, its edge a bright line.
  veils: {
    map: `
// Page k: x its distance to the page's sheet, y to its outer edge.
vec2 page(vec3 p, float k) {
  vec4 a = P[0];
  vec3 q = p - vec3(-4.2, -2.2, -0.8); q.xy *= rot(-0.75);
  float r = length(q.xz), angle = atan(q.z, q.x);
  float target = -1.25 + k * 0.16 + 0.55 * sin(r * 0.75 - k * 0.11 + q.y * 0.35 + a.x);
  float d = angle - target, sheet = cos(d) > 0.0 ? r * abs(sin(d)) : r;
  float edge = r - (5.3 + 0.7 * sin(q.y * 0.8 + k * 0.34 + a.y) - k * 0.09);
  return vec2(sheet * 0.55 - 0.003, edge);
}
vec2 map(vec3 p) {
  vec2 best = vec2(1e3, 0.0);
  for (int i = 0; i < 16; i++) { vec2 e = page(p, float(i)); float d = max(e.x, e.y); if (d < best.x) best = vec2(d, float(i)); }
  return best;
}`,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(1.2, 1.8, 7.5), rd = view(ro, vec3(0.0, -0.2, 0.0), uv, 1.6), l = normalize(vec3(-0.4, 0.8, 0.6));
  vec3 acc = vec3(0.0); float through = 1.0, t = 0.0;
  for (int i = 0; i < 280; i++) {
    vec3 p = ro + rd * t;
    vec2 h = map(p);
    if (h.x < 0.0015) {
      vec3 n = normal(p); n = dot(n, rd) > 0.0 ? -n : n;
      float e = page(p, h.y).y, rim = pow(1.0 - abs(dot(n, rd)), 2.5);
      float lip = smoothstep(-0.6, 0.0, e), line = smoothstep(-0.06, 0.0, e);
      vec3 tone = ramp(h.y / 15.0), base = mix(mix(tone, c4, 0.4), tone, lip);
      vec3 lit = base * (0.55 + 0.45 * max(dot(n, l), 0.0)) + 0.3 * pow(max(dot(reflect(-l, n), -rd), 0.0), 30.0);
      lit = mix(lit, mix(base, vec3(1.0), 0.6), 0.55 * rim) + 0.45 * line * mix(tone, vec3(1.0), 0.7);
      float alpha = mix(0.17, 0.9, max(rim, line));
      acc += through * alpha * lit; through *= 1.0 - alpha;
      if (through < 0.02) break;
      t += 0.025; continue;
    }
    t += h.x * 0.9;
    if (t > 24.0) break;
  }
  return acc + through * backdrop(uv);
}`,
  },
  // A tunnel of thin rounded slats seen from inside, wound into a vortex; slats come in runs of one colour, each a
  // plate with a soft edge, the far end lost in the deep colour.
  twist: {
    map: `
#define FIELD 0.25
float slat(vec3 p) { vec4 a = P[0]; return atan(p.y, p.x) / (2.0 * PI) * a.w + p.z * a.x + p.z * p.z * a.y; }
vec2 map(vec3 p) {
  float s = slat(p), f = fract(s) * 2.0 - 1.0;
  float R = 1.0 + 0.08 * sin(p.z * 0.3 + P[0].z);
  float plate = 0.6 * (1.0 - pow(abs(f), 6.0)) + 0.4 * (f * 0.5 + 0.5);
  return vec2((R * (1.0 - 0.05 * plate) - length(p.xy)) * FIELD, floor(s));
}`,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(P[1].x, P[1].y, 2.0), rd = view(ro, vec3(0.0, 0.0, -8.0), uv, 0.75), l = normalize(vec3(-0.3, 0.6, 1.0));
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 320; i++) { h = map(ro + rd * t); if (abs(h.x) < 0.0003 * t || t > 60.0) break; t += h.x; }
  vec3 p = ro + rd * t, n = normal(p), deep = mix(c4, bg, 0.1);
  float k = fract(sin(floor(mod(h.y, P[0].w) / 3.0) * 12.9898 + seed) * 43758.5453);
  vec3 base = k < 0.36 ? c1 : k < 0.6 ? c3 : k < 0.8 ? c2 : deep;
  float ao = occlusion(p, n, 0.008), spec = pow(max(dot(reflect(-l, n), -rd), 0.0), 24.0);
  vec3 col = base * (0.3 + 0.55 * max(dot(n, -rd), 0.0) + 0.35 * max(dot(n, l), 0.0)) * (0.35 + 0.65 * ao) + 0.25 * spec * ao;
  return mix(col, deep * 0.45, smoothstep(5.0, 28.0, t));
}`,
  },
  // A block of thin upright slices, each slice's outline waved a little more than the one before, its colour a step
  // along the forms' colours; on an unseen floor that only shows its shadow, before a two-tone field.
  slices: {
    map: `
#define FIELD 0.8
vec2 slice(vec3 q, float i) {
  vec4 a = P[0], b = P[1];
  float x = (i - (b.x - 1.0) * 0.5) * b.y;
  float wave = a.w * sin(q.y * a.z + i * 0.45 + a.y) * (0.4 + 0.6 * i / b.x);
  vec2 e = abs(vec2(q.y, q.z - wave)) - vec2(0.95 - 0.25, 0.9 - 0.25);
  float d2 = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.25;
  vec2 w = vec2(d2, abs(q.x - x) - b.y * 0.36);
  return vec2(min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.008, i);
}
vec2 map(vec3 p) {
  vec3 q = p - vec3(0.0, -0.04, 0.0); q.xz *= rot(P[0].x);
  vec4 b = P[1];
  float i0 = clamp(floor(q.x / b.y + b.x * 0.5), 0.0, b.x - 1.0);
  vec2 best = slice(q, i0), s = slice(q, max(i0 - 1.0, 0.0));
  if (s.x < best.x) best = s;
  s = slice(q, min(i0 + 1.0, b.x - 1.0));
  if (s.x < best.x) best = s;
  best.x *= FIELD;
  float ground = p.y + 1.0;
  return ground < best.x ? vec2(ground, -1.0) : best;
}`,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(0.0, 1.4, 7.5), rd = view(ro, vec3(0.0, -0.15, 0.0), uv, 2.3), l = normalize(vec3(-0.6, 0.85, 0.5));
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 200; i++) { h = map(ro + rd * t); if (h.x < 0.0004 * t || t > 30.0) break; t += h.x; }
  vec3 field = duo(uv);
  if (t > 30.0) return field;
  vec3 p = ro + rd * t, n = normal(p);
  float sh = shadow(p + n * 0.01, l, 8.0), ao = occlusion(p, n, 0.03);
  if (h.y < -0.5) return field * mix(0.55, 1.0, sh * ao);
  vec3 base = ramp(h.y / (P[1].x - 1.0));
  return base * (0.25 + 0.3 * ao + 0.7 * max(dot(n, l), 0.0) * sh) + 0.1 * pow(max(dot(reflect(-l, n), -rd), 0.0), 20.0) * sh;
}`,
  },
  // Thick tubes winding across the tile at several depths, fine rings across each and their colour stepping along it.
  tubes: {
    map: `
#define FIELD 0.75
vec2 map(vec3 p) {
  vec2 best = vec2(1e3, 0.0);
  for (int i = 0; i < 8; i++) {
    if (i >= count) break;
    vec4 a = P[i], b = Q[i];
    vec2 q = rot(b.w) * p.xy;
    float c = a.x + a.y * sin(q.x * a.z + a.w), s = a.y * a.z * cos(q.x * a.z + a.w);
    float d = length(vec2((q.y - c) / sqrt(1.0 + s * s), p.z - b.x)) - b.y;
    if (d < best.x) best = vec2(d, float(i));
  }
  return vec2(best.x * FIELD, best.y);
}`,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(0.0, 0.0, 7.0), rd = view(ro, vec3(0.0), uv, 2.0), l = normalize(vec3(-0.5, 0.7, 0.6));
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 160; i++) { h = map(ro + rd * t); if (h.x < 0.0004 * t || t > 20.0) break; t += h.x; }
  vec3 field = mix(bg, c4, 0.35);
  if (t > 20.0) return field;
  vec3 p = ro + rd * t, n = normal(p);
  vec4 b = Q[0];
  for (int i = 0; i < 8; i++) if (float(i) == h.y) b = Q[i];
  float along = (rot(b.w) * p.xy).x;
  float band = floor(fract(along * 0.09 + b.z) * 7.0) / 6.0;
  float ring = smoothstep(0.88, 1.0, abs(fract(along * 14.0) - 0.5) * 2.0);
  vec3 base = ramp(band) * (1.0 - 0.2 * ring);
  float sh = shadow(p + n * 0.01, l, 10.0), ao = occlusion(p, n, 0.06);
  vec3 col = base * (0.15 * ao + 0.95 * max(dot(n, l), 0.0) * sh) + 0.15 * pow(max(dot(reflect(-l, n), -rd), 0.0), 30.0) * sh;
  return mix(col, field, smoothstep(6.0, 10.0, t));
}`,
  },
  // Two networks of tubes woven through each other (the two labyrinths of a warped gyroid), one in the forms' colour,
  // one in the deep colour; the tubes thin away towards the eye, so the front edge is organic; the depths fade.
  lattice: {
    map: `
vec2 map(vec3 p) {
  vec4 a = P[0], b = P[1];
  vec3 q = p * a.w + a.xyz;
  q += 0.4 * sin(q.yzx * 0.55 + b.xyz);
  float g = dot(sin(q), cos(q.yzx)), T = mix(1.7, 0.75, smoothstep(0.8, -0.8, p.z + 0.3 * sin(p.x * 0.8 + b.w) + 0.25 * sin(p.y * 1.2)));
  float light = (T - g), dark = (g + T);
  return light < dark ? vec2(light / a.w * 0.4, 1.0) : vec2(dark / a.w * 0.4, -1.0);
}`,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(0.0, 0.0, 4.5), rd = view(ro, vec3(0.2, -0.1, 0.0), uv, 1.6), l = normalize(vec3(-0.5, 0.75, 0.45));
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 300; i++) { h = map(ro + rd * t); if (h.x < 0.0004 * t || t > 18.0) break; t += h.x; }
  vec3 deep = mix(c4, bg, 0.15);
  if (t > 18.0) return deep;
  vec3 p = ro + rd * t, n = normal(p);
  vec3 base = h.y > 0.0 ? c1 : mix(c4, c3, 0.25);
  // The field's distances are cautious (about half the true ones): occlusion measured in true units.
  float o = 0.0;
  for (int i = 1; i <= 5; i++) { float s = 0.07 * float(i); o += max(s - map(p + n * s).x * 2.2, 0.0) / s; }
  float ao = clamp(1.0 - 0.22 * o, 0.0, 1.0), key = max(dot(n, l), 0.0);
  vec3 col = base * (0.3 * ao + 0.3 * max(dot(n, -rd), 0.0) * ao + 0.6 * key * (0.4 + 0.6 * ao)) + (h.y > 0.0 ? 0.22 : 0.1) * pow(max(dot(reflect(-l, n), -rd), 0.0), 30.0) * ao;
  return mix(col, deep, smoothstep(4.0, 8.5, t));
}`,
  },
  // Thin sheets folded around a centre like petals, each waved as it goes out, deeper in colour towards the heart.
  frills: {
    map: `
#define FIELD 0.5
vec2 ruffle(vec3 p, float k) {
  vec4 a = P[0];
  float y0 = -1.0 + k * 0.24, R = 2.7 - k * 0.25;
  float r = length(p.xz), angle = atan(p.z, p.x);
  float wave = 0.3 * R / 2.7 * sin(angle * (5.0 + mod(k, 3.0)) + k * 1.3 + a.x + r * 0.9) * smoothstep(0.3, R, r);
  return vec2(abs(p.y - y0 - wave - 0.14 * r * r / R) - 0.016, r - R);
}
vec2 map(vec3 p) {
  vec2 best = vec2(1e3, 0.0);
  for (int i = 0; i < 8; i++) { vec2 e = ruffle(p, float(i)); float d = smax(e.x * FIELD, e.y * 0.8, 0.03); if (d < best.x) best = vec2(d, float(i)); }
  return best;
}`,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(0.0, 3.4, 5.4), rd = view(ro, vec3(0.0, -0.1, 0.0), uv, 1.35), l = normalize(vec3(-0.5, 0.8, 0.4));
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 240; i++) { h = map(ro + rd * t); if (h.x < 0.0005 * t || t > 20.0) break; t += h.x; }
  vec3 field = backdrop(uv);
  if (t > 20.0) return field;
  vec3 p = ro + rd * t, n = normal(p); n = dot(n, rd) > 0.0 ? -n : n;
  vec3 base = ramp(h.y / 7.0);
  float ao = occlusion(p, n, 0.04), sh = shadow(p + n * 0.01, l, 10.0);
  vec3 col = base * (0.3 * ao + 0.75 * max(dot(n, l), 0.0) * sh) + 0.15 * pow(max(dot(reflect(-l, n), -rd), 0.0), 30.0) * sh;
  return col + base * 0.25 * pow(1.0 - abs(dot(n, rd)), 3.0) * ao;
}`,
  },
  // Layers of paper cut along the contours of a mound, stacked, each casting a soft shadow on the one below, their
  // colours going from the field to the deep colour at the core.
  strata: {
    map: `
float mound(vec2 x) { vec4 a = P[0]; vec2 q = (x - a.xy) * vec2(0.75, 1.0); return 1.3 - length(q) * 0.62 + 0.3 * fbm(x * 0.9 + a.z) + 0.06 * sin(x.x * 2.6 + x.y * 1.7 + a.w); }
vec2 map(vec3 p) { return vec2(1.0, 0.0); }`,
    pixel: `
vec3 layer(float t) { return t < 0.25 ? mix(bg, c1, t / 0.25) : t < 0.55 ? mix(c1, c2, (t - 0.25) / 0.3) : t < 0.8 ? mix(c2, c3, (t - 0.55) / 0.25) : mix(c3, c4, (t - 0.8) / 0.2); }
vec3 pixel(vec2 uv) {
  vec2 x = uv * 3.0, L = normalize(vec2(-0.7, 0.7));
  float f = mound(x) * 18.0, k = floor(f);
  if (k < 1.0) return backdrop(uv);
  float sh = 0.0;
  for (int i = 1; i <= 6; i++) if (mound(x + L * 0.02 * float(i)) * 18.0 >= k + 1.0) sh += (1.0 - float(i) / 7.0) / 3.0;
  float lip = 1.0 - smoothstep(0.0, 0.1, fract(f));
  vec3 base = layer(clamp(k / 27.0, 0.0, 1.0));
  return base * (1.0 - 0.5 * clamp(sh, 0.0, 1.0)) + 0.12 * lip * mix(base, vec3(1.0), 0.5);
}`,
  },
  // Paper craft seen from above: curled strips standing on the floor, a ball, a card cut along a wavy line with a
  // wavy groove; the paper's grain, a low light and long soft shadows, all in tints of one colour.
  paper: {
    map: `
#define FIELD 0.8
float curl(vec3 p, vec4 a, vec4 b) {
  vec2 q = p.xz - a.xy;
  float d = mod(atan(q.y, q.x) - b.x - b.y * 0.5 + PI, 2.0 * PI) - PI;
  vec2 e0 = a.z * vec2(cos(b.x), sin(b.x)), e1 = a.z * vec2(cos(b.x + b.y), sin(b.x + b.y));
  float d2 = abs(d) < b.y * 0.5 ? abs(length(q) - a.z) : min(length(q - e0), length(q - e1));
  float h = a.w * (0.55 + 0.45 * cos(clamp(d / (b.y * 0.5), -1.0, 1.0) * 1.4));
  vec2 w = vec2(d2 - 0.018, abs(p.y - h * 0.5) - h * 0.5);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.004;
}
float card(vec3 p) {
  vec4 a = P[0];
  float edge = a.x + 0.22 * sin(p.z * 2.6 + a.y);
  vec2 w = vec2((edge - p.x) / 1.27, abs(p.y - 0.06) - 0.06);
  float c = min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.01;
  float groove = (abs(p.x - edge - 0.6) - 0.07) / 1.27;
  return max(c, -max(groove, 0.05 - p.y));
}
vec2 map(vec3 p) {
  vec2 best = vec2(p.y, -1.0);
  float c = card(p); if (c < best.x) best = vec2(c, 3.0);
  for (int i = 1; i <= 3; i++) { float s = curl(p, P[i], Q[i]); if (s < best.x) best = vec2(s, Q[i].z); }
  float b = length(p - vec3(P[4].x, P[4].z, P[4].y)) - P[4].z; if (b < best.x) best = vec2(b, 2.0);
  return vec2(best.x * FIELD, best.y);
}`,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(0.0, 7.5, 2.6), rd = view(ro, vec3(0.0, 0.0, 0.2), uv, 1.45), l = normalize(vec3(-0.75, 0.5, -0.4));
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 200; i++) { h = map(ro + rd * t); if (h.x < 0.0004 * t || t > 20.0) break; t += h.x; }
  vec3 p = ro + rd * t, n = normal(p);
  vec3 base = h.y < -0.5 ? c1 * 0.8 : h.y < 0.5 ? c1 : h.y < 1.5 ? mix(c1, c2, 0.5) : h.y < 2.5 ? mix(c1, vec3(1.0), 0.55) : mix(c1, vec3(1.0), 0.72);
  base *= 0.95 + 0.1 * noise(p.xz * 90.0 + p.y * 40.0);
  float sh = shadow(p + n * 0.01, l, 12.0), ao = occlusion(p, n, 0.05);
  return base * (0.4 * ao + 0.85 * max(dot(n, l), 0.0) * sh);
}`,
  },
  // A soft form with fine ridges like a fingerprint, its colour shifting with the angle (an opal's play of colour),
  // and a smooth sphere resting against it.
  opal: {
    map: `
#define FIELD 0.8
vec2 map(vec3 p) {
  vec4 a = P[0];
  vec3 q = p; q.xy *= rot(a.x);
  float blob = (length(q / vec3(1.35, 0.8, 0.85)) - 1.0) * 0.75;
  blob = smin(blob, length(q - vec3(-1.0, -0.55, 0.35)) - 0.62, 0.55);
  blob = smin(blob, length(q - vec3(0.95, 0.45, -0.25)) - 0.55, 0.5);
  float ball = length(p - a.yzw) - 0.68;
  return blob * FIELD < ball ? vec2(blob * FIELD, 0.0) : vec2(ball, 1.0);
}`,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(0.0, 0.3, 6.5), rd = view(ro, vec3(0.0, 0.05, 0.0), uv, 1.9), l = normalize(vec3(-0.5, 0.7, 0.6));
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 180; i++) { h = map(ro + rd * t); if (h.x < 0.0004 * t || t > 20.0) break; t += h.x; }
  if (t > 20.0) return backdrop(uv);
  vec3 p = ro + rd * t, n = normal(p);
  if (h.y < 0.5) {
    vec3 q = p; q.xy *= rot(P[0].x);
    float phase = 52.0 * (q.x * 0.55 + q.y * 0.85) + 5.0 * sin(q.z * 2.2 + q.y * 1.6) + 3.0 * sin(q.x * 1.7);
    vec3 g = vec3(0.55, 0.85, 0.0); g = normalize(g - n * dot(g, n) + 0.0001);
    n = normalize(n + 0.12 * cos(phase) * g);
  }
  float facing = max(dot(n, -rd), 0.0), play = fract(0.15 + 1.1 * (1.0 - facing) + 0.18 * p.y + 0.12 * p.x);
  vec3 base = h.y < 0.5 ? ramp(abs(play * 2.0 - 1.0)) : ramp(0.5 + 0.4 * n.y - 0.3 * n.x);
  float sh = shadow(p + n * 0.01, l, 8.0), ao = occlusion(p, n, 0.05);
  return base * (0.35 * ao + 0.7 * max(dot(n, l), 0.0) * sh) + 0.25 * pow(max(dot(reflect(-l, n), -rd), 0.0), 40.0) * sh + 0.3 * pow(1.0 - facing, 2.0) * mix(base, vec3(1.0), 0.5);
}`,
  },
  // Folds of liquid metal: a mirror that shows a studio in the set's colours, a soft box and a bright horizon.
  chrome: {
    map: `
#define FIELD 0.75
vec2 map(vec3 p) {
  vec2 best = vec2(1e3, 0.0);
  for (int i = 0; i < 8; i++) {
    if (i >= count) break;
    vec4 a = P[i], b = Q[i];
    vec2 q = rot(b.w) * p.xy;
    float c = a.x + a.y * sin(q.x * a.z + a.w), s = a.y * a.z * cos(q.x * a.z + a.w);
    float d = length(vec2((q.y - c) / sqrt(1.0 + s * s), (p.z - b.x) * 0.8)) - b.y;
    best.x = smin(best.x, d, 0.12);
  }
  return vec2(best.x * FIELD, 0.0);
}`,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(0.0, 0.0, 7.0), rd = view(ro, vec3(0.0), uv, 2.0);
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 180; i++) { h = map(ro + rd * t); if (h.x < 0.0004 * t || t > 20.0) break; t += h.x; }
  if (t > 20.0) return backdrop(uv);
  vec3 p = ro + rd * t, n = normal(p);
  vec3 col = env(reflect(rd, n)) * (0.55 + 0.45 * pow(1.0 - max(dot(n, -rd), 0.0), 3.0)) * (0.5 + 0.5 * occlusion(p, n, 0.06));
  return col;
}`,
  },
  // A wavy sheet in stripes, the light ones raised a little, so each stripe casts a fine shadow on the next.
  stripes: {
    map: `
#define FIELD 0.4
float wave(vec2 v) { vec4 a = P[0]; return 0.45 * sin(v.x * 0.9 + 0.7 * sin(v.y * 0.8 + a.x) + a.y) + 0.25 * sin(v.y * 1.1 - v.x * 0.4 + a.z); }
float band(vec2 v) { return v.y * 3.2 + 1.2 * wave(v) + P[0].w; }
float height(vec2 v) { float b = fract(band(v)); return wave(v) + 0.05 * smoothstep(0.42, 0.5, b) * (1.0 - smoothstep(0.92, 1.0, b)); }` + TERRAIN,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(0.0, 2.6, 5.0), rd = view(ro, vec3(0.0, -0.2, 0.0), uv, 1.5), l = normalize(vec3(-0.6, 0.7, 0.3));
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 260; i++) { h = map(ro + rd * t); if (h.x < 0.0004 * t || t > 25.0) break; t += h.x; }
  if (t > 25.0) return backdrop(uv);
  vec3 p = ro + rd * t, n = normal(p);
  vec3 base = fract(band(p.xz)) > 0.5 ? c1 : mix(c4, c3, 0.15);
  float sh = shadow(p + n * 0.01, l, 12.0), ao = occlusion(p, n, 0.03);
  vec3 col = base * (0.25 * ao + 0.85 * max(dot(n, l), 0.0) * sh) + 0.15 * pow(max(dot(reflect(-l, n), -rd), 0.0), 30.0) * sh;
  return mix(col, backdrop(uv), smoothstep(9.0, 22.0, t));
}`,
  },
  // Liquid swirls of two colours and a thin third, glossy: a surface marbled like poured paint.
  marble: {
    map: `
#define FIELD 0.5
#define SAMPLES 2
float swirl(vec2 v) { vec4 a = P[0]; vec2 w = vec2(flow(v * 0.35 + a.x), flow(v * 0.35 + a.y + 4.0)); return v.x * 0.5 + v.y * 0.25 + 3.2 * flow(v * 0.3 + 2.4 * w + a.z); }
float height(vec2 v) { return 0.05 * smoothstep(0.3, 0.7, 0.5 + 0.5 * sin(swirl(v) * 5.0)); }` + TERRAIN,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(0.0, 6.0, 2.2), rd = view(ro, vec3(0.0), uv, 1.5), l = normalize(vec3(-0.5, 0.75, 0.4));
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 120; i++) { h = map(ro + rd * t); if (h.x < 0.0005 * t || t > 20.0) break; t += h.x; }
  vec3 p = ro + rd * t, n = normal(p);
  float s = 0.5 + 0.5 * sin(swirl(p.xz) * 5.0);
  vec3 base = mix(mix(c4, c3, 0.1), c1, smoothstep(0.35, 0.65, s));
  base = mix(base, c2, 1.0 - smoothstep(0.0, 0.07, abs(s - 0.5)));
  vec3 r = reflect(rd, n);
  float fres = 0.04 + 0.5 * pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
  return base * (0.35 + 0.65 * max(dot(n, l), 0.0)) + 0.6 * pow(max(dot(r, l), 0.0), 80.0) + fres * env(r) * 0.6;
}`,
  },
  // A relief of rounded ridges winding like a maze, seen from above in a raking light.
  relief: {
    map: `
#define FIELD 0.22
#define SAMPLES 2
float height(vec2 v) { vec4 a = P[0]; float s = flow(v * 0.6 + 1.3 * vec2(flow(v * 0.5 + a.x), flow(v * 0.5 + a.y)) + a.z); return 0.13 * (1.0 - smoothstep(0.0, 0.7, abs(sin(s * 10.0)))); }` + TERRAIN,
    pixel: `
vec3 pixel(vec2 uv) {
  vec3 ro = vec3(0.0, 6.0, 2.4), rd = view(ro, vec3(0.0), uv, 1.6), l = normalize(vec3(-0.8, 0.45, 0.2));
  float t = 0.0; vec2 h = vec2(1.0, 0.0);
  for (int i = 0; i < 200; i++) { h = map(ro + rd * t); if (h.x < 0.0005 * t || t > 20.0) break; t += h.x; }
  vec3 p = ro + rd * t, n = normal(p);
  vec3 base = mix(c1, c2, 0.5 * smoothstep(0.0, 0.13, height(p.xz)));
  float sh = shadow(p + n * 0.01, l, 10.0), ao = occlusion(p, n, 0.03);
  return base * (0.4 * ao + 0.8 * max(dot(n, l), 0.0) * sh);
}`,
  },
};

/** The fragment shader of one sculpture. */
export function sculpture(name: Sculpture): string {
  const scene = SCENE[name];
  return HEAD + scene.map + MARCH + scene.pixel + TAIL;
}

/** A sculpture's settings, chosen to fill a tile of the given width/height: the uniforms P and Q, and a count. */
export function sculpt(name: Sculpture, aspect: number, between: (low: number, high: number) => number, P: Float32Array, Q: Float32Array): number {
  const set = (i: number, p: number[], q: number[] = [0, 0, 0, 0]) => { P.set(p, i * 4); Q.set(q, i * 4); };
  const sign = () => (between(0, 1) < 0.5 ? -1 : 1);
  const phases = () => [between(0, 6.28), between(0, 6.28), between(0, 6.28), between(0, 6.28)];
  if (name === 'twist') { set(0, [sign() * between(0.9, 1.4), between(0.01, 0.04), between(0, 6.28), 3 * Math.round(between(13, 18))]); set(1, [between(0.35, 0.55) * sign(), between(-0.35, 0.35), 0, 0]); return 1; }
  if (name === 'slices') { const n = Math.round(between(20, 28)); set(0, [sign() * between(0.45, 0.75), between(0, 6.28), between(3, 4.5), between(0.12, 0.2)]); set(1, [n, 1.9 / n, 0, 0]); return 1; }
  if (name === 'tubes') {
    const count = Math.max(4, Math.min(7, Math.round(aspect * 2.5)));
    for (let i = 0; i < count; i++) set(i, [(i / (count - 1) - 0.5) * 4.2 + between(-0.3, 0.3), between(0.6, 1.3), between(0.7, 1.5), between(0, 6.28)], [between(-1.6, 0.6), between(0.5, 0.72), between(0, 1), between(-1.2, 1.2)]);
    return count;
  }
  if (name === 'chrome') {
    // Folds: tubes nested one above the other, each a step behind, all swinging alike.
    const count = 7, turn = between(-0.6, 0.6), swing = between(0.5, 0.8), freq = between(0.7, 1.0), phase = between(0, 6.28);
    for (let i = 0; i < count; i++) set(i, [(i - (count - 1) / 2) * 0.78, swing * between(0.85, 1.15), freq, phase + i * between(0.15, 0.35)], [-i * 0.3, between(0.5, 0.62), 0, turn]);
    return count;
  }
  if (name === 'lattice') { set(0, [between(0, 6.28), between(0, 6.28), between(0, 6.28), between(2.4, 3.0)]); set(1, phases()); return 1; }
  if (name === 'strata') { set(0, [sign() * between(0.6, 1.8), between(-1.2, -0.3), between(0, 6.28), between(0, 6.28)]); return 1; }
  if (name === 'opal') { const side = sign(); set(0, [between(-0.5, 0.5), side * between(0.8, 1.4), between(0.6, 1.0), between(0.6, 1.0)]); return 1; }
  if (name === 'paper') {
    // The card's edge and phase; three curls (centre x and z, radius, height; start angle, sweep, colour); the ball.
    set(0, [between(1.3, 2.1), between(0, 6.28), 0, 0]);
    for (let i = 1; i <= 3; i++) set(i, [between(-2.6, 0.4), between(-1.0, 1.0), between(0.9, 1.5), between(0.9, 1.5)], [between(0, 6.28), between(2.2, 3.6), i % 2, 0]);
    set(4, [between(-0.4, 0.9), between(-0.8, 0.8), between(0.4, 0.52), 0]);
    return 1;
  }
  set(0, phases());
  return 1;
}
