// The pattern playground (the owner, 2026-12-19: "if we click on a pattern, it opens in a playground and we can modify
// some of the parameters"): /styles/patterns/playground/?shape=veils&colors=colorful&palette=orange. The address is the
// tile's attributes; the page draws that tile large, with material's controls beside it for its group, kind, colours
// and seed (and Layers' waves, M3 shapes' density), and the markup to copy. src/client/pattern-playground.ts redraws.
import { PATTERN_GROUPS } from './hero-patterns';
import { COLOUR_KEYS, DENSITY_LIMITS, LAYER_LIMITS, attributesFromState, stateFromAttributes, tileMarkup, type Attributes, type PlaygroundGroup } from '../shared/pattern-state';

const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
// Markup for a material element inside the page: nested server-rendered elements cannot each declare a shadow root.
const raw = (tag: string, attributes: Record<string, string | number | boolean>, inner = '') =>
  `<${tag}${Object.entries(attributes).filter(([, value]) => value !== false).map(([name, value]) => value === true ? ` ${name}` : ` ${name}="${escape(String(value))}"`).join('')}>${inner}</${tag}>`;

/** Each group's kinds, and the colour presets its tiles show (a density alone is the slider's, not a preset). */
export const playgroundGroups = (): PlaygroundGroup[] => PATTERN_GROUPS.map(group => ({
  slug: group.slug, title: group.title,
  kinds: group.subgroups.map(sub => ({ id: sub.id, title: sub.title, base: sub.base })),
  presets: group.subgroups[0]!.variations
    .filter(variation => group.slug === 'layers' || Object.keys(variation.attributes).every(key => (COLOUR_KEYS as readonly string[]).includes(key)))
    .map(variation => ({ name: variation.name, attributes: variation.attributes })),
}));

/** The link that opens a tile in the playground. */
export const playgroundHref = (attributes: Attributes) => `/styles/patterns/playground/?${new URLSearchParams(attributes)}`;

const select = (name: string, label: string, value: string, options: [string, string][]) =>
  raw('m-select', { variant: 'outlined', label, name, value }, options.map(([option, text]) => raw('m-select-option', { value: option }, escape(text))).join(''));
const slider = (name: string, label: string, value: number, [min, max]: readonly [number, number], step = 1) =>
  `<div class="pattern-playground__field"><span class="pattern-playground__label" id="pattern-${name}-label">${label}</span>`
  + raw('m-slider', { name, min, max, step, value, labeled: true, 'aria-labelledby': `pattern-${name}-label` }) + '</div>';

export function patternPlayground(query: URLSearchParams) {
  const groups = playgroundGroups();
  const state = stateFromAttributes(groups, Object.fromEntries(query));
  const attributes = attributesFromState(groups, state);
  const shown = (slug: string) => slug === state.group ? '' : ' hidden';
  const controls = select('group', 'Group', state.group, groups.map(group => [group.slug, group.title]))
    + groups.map(group => `<div class="pattern-playground__group" data-group="${group.slug}"${shown(group.slug)}>`
      + select(`kind-${group.slug}`, 'Kind', group.slug === state.group ? state.kind : group.kinds[0]!.id, group.kinds.map(kind => [kind.id, kind.title]))
      + select(`preset-${group.slug}`, 'Colours', String(group.slug === state.group ? state.preset : 0), group.presets.map((preset, index) => [String(index), preset.name]))
      + '</div>').join('')
    + `<div class="pattern-playground__seed">${raw('m-text-field', { variant: 'outlined', label: 'Seed', name: 'seed', value: state.seed, autocomplete: 'off', spellcheck: 'false' })}`
    + `${raw('m-button', { variant: 'tonal', type: 'button', 'data-pattern-shuffle': true }, 'New seed')}</div>`
    + `<div class="pattern-playground__params" data-params="layers"${shown('layers')}>`
    + slider('waves', 'Waves', state.waves, LAYER_LIMITS.waves) + slider('depth', 'Darkened at the back', state.depth, LAYER_LIMITS.depth)
    + slider('points', 'Points per wave', state.points, LAYER_LIMITS.points) + slider('amplitude', 'Amplitude', state.amplitude, LAYER_LIMITS.amplitude, 4)
    + raw('m-switch', { name: 'gradient', checked: state.gradient }, '<span class="pattern-playground__label">Gradients</span>') + '</div>'
    + `<div class="pattern-playground__params" data-params="shapes"${shown('shapes')}>${slider('density', 'Density', state.density, DENSITY_LIMITS, 0.1)}</div>`;
  const html = `<div class="pattern-playground" data-pattern-playground data-groups="${escape(JSON.stringify(groups))}">`
    + `<div class="pattern-playground__stage">${tileMarkup(attributes).replace('class="page-hero__art"', 'class="page-hero__art pattern-art"')}</div>`
    + `<form class="pattern-playground__form" aria-label="Pattern settings">${controls}</form>`
    + `<div class="pattern-playground__output"><h2 id="markup">Markup</h2><p>The tile on a page: a page's header art, a card's media or a background. Its address keeps these settings.</p>`
    + `<pre class="pattern-playground__code"><code data-pattern-code>${escape(tileMarkup(attributes))}</code></pre>`
    + `${raw('m-button', { variant: 'tonal', type: 'button', 'data-pattern-copy': true }, 'Copy markup')}</div></div>`;
  return { html, toc: [{ id: 'markup', title: 'Markup' }] };
}
