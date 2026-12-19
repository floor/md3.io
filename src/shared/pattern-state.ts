// The pattern playground's state (the owner, 2026-12-19: "a playground to create our own patterns or modify them"),
// shared by the server, which draws the page for an address, and the browser, which redraws as the controls move.
// A pattern is its tile's data attributes (src/client/pattern-draw.ts); the playground reads them into a few
// settings and writes them back, leaving out what equals the drawers' defaults.

export type Attributes = Record<string, string>;
export type PlaygroundKind = { id: string; title: string; base: Attributes };
export type PlaygroundPreset = { name: string; attributes: Attributes };
export type PlaygroundGroup = { slug: string; title: string; kinds: PlaygroundKind[]; presets: PlaygroundPreset[] };
export type PatternState = {
  group: string; kind: string; preset: number; seed: string;
  waves: number; depth: number; points: number; amplitude: number; gradient: boolean; density: number;
};

/** The colour attributes a preset sets; the rest of a preset (a layer's waves, depth…) moves the sliders. */
export const COLOUR_KEYS = ['roles', 'colors', 'palette'] as const;
/** The Layers drawer's defaults (src/client/hero-waves.ts): points and amplitude as the top of their range. */
export const LAYER_DEFAULTS = { waves: 7, depth: 3, points: 8, amplitude: 64, gradient: false } as const;
export const LAYER_LIMITS = { waves: [1, 16], depth: [0, 8], points: [2, 16], amplitude: [0, 200] } as const;
export const DENSITY_LIMITS = [0.4, 2] as const;

/** The seed a drawer takes when the tile names none: the kind's own name. */
export const defaultSeed = (base: Attributes) => base.shape === 'shapes' ? `shapes-${base.layout ?? 'scattered'}` : base.shape ?? '';

const top = (range: string | undefined, fallback: number) => {
  const value = Number(range?.split('-').pop());
  return Number.isFinite(value) ? value : fallback;
};
const within = (value: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, value));

/** A tile's attributes as the playground's settings: its group and kind, the preset its colours match, its seed. */
export function stateFromAttributes(groups: PlaygroundGroup[], attributes: Attributes): PatternState {
  const found = groups.flatMap(group => group.kinds.map(kind => ({ group, kind })))
    .find(({ kind }) => kind.base.shape === attributes.shape && (kind.base.layout ?? '') === (attributes.layout ?? ''));
  const group = found?.group ?? groups[0]!;
  const kind = found?.kind ?? group.kinds[0]!;
  // The preset whose colours the tile carries: every colour key equal, missing ones included.
  const preset = Math.max(0, group.presets.findIndex(item => COLOUR_KEYS.every(key => (item.attributes[key] ?? '') === (attributes[key] ?? ''))));
  return {
    group: group.slug, kind: kind.id, preset,
    seed: attributes.seed || defaultSeed(kind.base),
    waves: within(Number(attributes.waves ?? LAYER_DEFAULTS.waves) || LAYER_DEFAULTS.waves, LAYER_LIMITS.waves),
    depth: within(Number(attributes.depth ?? LAYER_DEFAULTS.depth), LAYER_LIMITS.depth),
    points: within(top(attributes.points, LAYER_DEFAULTS.points), LAYER_LIMITS.points),
    amplitude: within(top(attributes.amplitude, LAYER_DEFAULTS.amplitude), LAYER_LIMITS.amplitude),
    gradient: attributes.gradient === 'on',
    density: within(Number(attributes.density ?? 1) || 1, DENSITY_LIMITS),
  };
}

/** The settings as a tile's attributes, leaving out each default. */
export function attributesFromState(groups: PlaygroundGroup[], state: PatternState): Attributes {
  const group = groups.find(item => item.slug === state.group) ?? groups[0]!;
  const kind = group.kinds.find(item => item.id === state.kind) ?? group.kinds[0]!;
  const preset = group.presets[state.preset] ?? group.presets[0];
  const attributes: Attributes = { ...kind.base };
  for (const key of COLOUR_KEYS) if (preset?.attributes[key]) attributes[key] = preset.attributes[key];
  if (group.slug === 'layers') {
    if (state.waves !== LAYER_DEFAULTS.waves) attributes.waves = String(state.waves);
    if (state.depth !== LAYER_DEFAULTS.depth) attributes.depth = String(state.depth);
    if (state.points !== LAYER_DEFAULTS.points) attributes.points = `${Math.max(2, Math.round(state.points / 2))}-${state.points}`;
    if (state.amplitude !== LAYER_DEFAULTS.amplitude) attributes.amplitude = `${Math.round(state.amplitude / 2)}-${state.amplitude}`;
    if (state.gradient) attributes.gradient = 'on';
  }
  if (group.slug === 'shapes' && state.density !== 1) attributes.density = String(state.density);
  if (state.seed && state.seed !== defaultSeed(kind.base)) attributes.seed = state.seed;
  return attributes;
}

/** A preset's settings for the sliders (Layers' Calm, Busy…), the defaults where it names none. */
export function presetLayers(preset: PlaygroundPreset | undefined) {
  const attributes = preset?.attributes ?? {};
  return {
    waves: Number(attributes.waves ?? LAYER_DEFAULTS.waves), depth: Number(attributes.depth ?? LAYER_DEFAULTS.depth),
    points: top(attributes.points, LAYER_DEFAULTS.points), amplitude: top(attributes.amplitude, LAYER_DEFAULTS.amplitude),
    gradient: attributes.gradient === 'on',
  };
}

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** The markup that draws the pattern on a page: the tile and its attributes. */
export const tileMarkup = (attributes: Attributes) =>
  `<div class="page-hero__art" aria-hidden="true"${Object.entries(attributes).map(([key, value]) => ` data-${key}="${escapeHtml(value)}"`).join('')}></div>`;
