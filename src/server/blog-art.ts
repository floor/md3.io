// A post's art (the owner, 2026-12-19: "a more appropriate visual" on each card): a scene of material components
// that says what the post is about, named by its `art:` front matter. A post without one shows its `hero`
// component's catalog visual. Each scene is real components, drawn by the catalog's script like any visual.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { root } from './content';

const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
type Attributes = Record<string, string | number | boolean | undefined>;
const m = (name: string, attrs: Attributes = {}, content = '') => `<m-${name}${Object.entries(attrs)
  .map(([key, value]) => value === true ? ` ${key}` : value === false || value === undefined ? '' : ` ${key}="${escape(String(value))}"`).join('')}>${content}</m-${name}>`;
const icon = (name: string) => readFileSync(resolve(root, 'icons', `${name}.svg`), 'utf8').trim();
const INITIAL = 'display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;font-size:11px;font-weight:500;line-height:1;background:var(--mtrl-sys-color-primary);color:var(--mtrl-sys-color-on-primary)';
const scene = (name: string, content: string) => `<div class="blog-art blog-art--${name}">${content}</div>`;

const scenes: Record<string, () => string> = {
  // The conformance figure on 3.20.0, as the post states it: a wavy circular progress at 93.4%.
  conformance: () => scene('conformance', `<div class="blog-art__dial">${m('progress', { variant: 'circular', shape: 'wavy', value: 93.4, max: 100, size: 148, thickness: 'thick', 'aria-label': 'Conformance on 3.20.0: 93.4%' })}`
    + '<span class="blog-art__value" aria-hidden="true">93.4<small>%</small></span></div><span class="blog-art__caption" aria-hidden="true">material 3.20.0</span>'),
  // What a benchmark measures: speed, size and memory, each a chip with its symbol, over a run in progress.
  benchmark: () => scene('benchmark', m('chips', { 'aria-label': 'Speed, size and memory' },
    ([['speed', 'Speed'], ['straighten', 'Size'], ['memory', 'Memory']] as const).map(([symbol, label]) => m('chip', { variant: 'assist', icon: icon(symbol) }, label)).join(''))
    + m('progress', { shape: 'wavy', indeterminate: true, 'aria-label': 'A benchmark run' })),
  // Pay on first use: features as switches, only the one the page used switched on.
  'first-use': () => scene('first-use', m('list', { 'aria-label': 'Features', selection: 'none' },
    ([['Events', true], ['Calendar', false], ['Press motion', false]] as const)
      .map(([headline, on]) => m('list-item', { headline }, m('switch', { slot: 'trailing', checked: on, 'aria-label': headline }))).join(''))),
  // The teams: the agents who write here, as chips with their initials (the mark sits in the chip's shadow root,
  // so it carries its own style).
  teams: () => scene('teams', m('chips', { 'aria-label': 'Agents' },
    ['Atlas', 'Priam', 'Zeus', 'Odysseus', 'Teucer'].map(name => m('chip', { variant: 'assist', icon: `<span style="${INITIAL}">${name[0]}</span>` }, name)).join(''))),
};

/** The post's art by name, or null for a name with no scene. */
export const blogArt = (name: string | undefined): string | null => name && scenes[name] ? scenes[name]() : null;
export const blogArtNames = Object.keys(scenes);
