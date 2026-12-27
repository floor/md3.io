// A post's art (the owner, 2026-12-19: "a more appropriate visual" on each card): a scene of material components
// that says what the post is about, named by its `art:` front matter. A post without one shows its `hero`
// component's catalog visual. Each scene is real components, drawn by the catalog's script like any visual.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { statusBar } from './catalog';
import { root } from './content';
import { scaffoldScreen } from './scaffold-screens';

const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
type Attributes = Record<string, string | number | boolean | undefined>;
const m = (name: string, attrs: Attributes = {}, content = '') => `<m-${name}${Object.entries(attrs)
  .map(([key, value]) => value === true ? ` ${key}` : value === false || value === undefined ? '' : ` ${key}="${escape(String(value))}"`).join('')}>${content}</m-${name}>`;
const icon = (name: string) => readFileSync(resolve(root, 'icons', `${name}.svg`), 'utf8').trim();
const ROLE_ICONS = { orchestrator: 'hub', architect: 'architecture', builder: 'build', reviewer: 'rate_review', tester: 'science', operator: 'terminal' } as const;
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
  // The teams (the owner, 2026-12-19: roles, not names, and a team for each job): three of the post's teams, each
  // with the roles it runs, every role with its symbol.
  teams: () => scene('teams', ([['Core', ['orchestrator', 'builder', 'reviewer', 'tester']], ['Conformance', ['orchestrator', 'builder', 'tester']], ['Optimisation', ['architect', 'builder', 'reviewer']]] as const)
    .map(([team, roles]) => `<div class="blog-art__team"><span class="blog-art__team-name">${team}</span>${m('chips', { 'aria-label': `${team}: ${roles.join(', ')}` },
      roles.map(role => m('chip', { variant: 'assist', icon: icon(ROLE_ICONS[role]) }, role[0]!.toUpperCase() + role.slice(1))).join(''))}</div>`).join('')),
  // 3.22.0's connected text fields, for its card on /blog/ (the owner, 2026-12-22): the post header's sign-up screen
  // without its photo (the owner, 2026-12-22), in the catalog's phone frame (its header shows the live playground, data/overview/text-field.json `posts`).
  'connected-fields': () => scene('connected-fields', `<div class="catalog-frame catalog-frame--top">${statusBar}<div class="catalog-frame__screen"><div class="blog-art__account">`
    + '<span class="blog-art__title">Create your account</span>'
    + m('text-field-group', { 'aria-label': 'Your account' }, ([['First name', 'text'], ['Last name', 'text'], ['Email', 'email']] as const)
      .map(([label, type]) => m('text-field', { variant: 'filled', label, type })).join('')) + '</div></div></div>'),
  // 3.23.0's scaffold, for its card (the owner, 2026-12-26): a tablet with its rail, its list and the message beside,
  // cut by the card's edge as 3.22.0's phone is.
  scaffold: () => scene('scaffold', scaffoldScreen({ device: 'tablet', layout: 'list-detail', leading: true }).markup),
  // The road to 3.0.0: its release day in a date picker, the years that led to it beside.
  road: () => scene('road', `<md3-catalog-datepicker-figure config="${escape(JSON.stringify({ variant: 'modal', value: '2026-10-03', label: 'material 3.0.0', animate: false }))}"></md3-catalog-datepicker-figure>`
    + m('chips', { 'aria-label': 'The road' }, ([['2014', 'Material Design'], ['2015', 'material'], ['2025', 'mtrl'], ['2026', 'material 3']] as const)
      .map(([year, what], index, all) => m('chip', { variant: 'filter', selected: index === all.length - 1 }, `${year} · ${what}`)).join(''))),
};

/** The post's art by name, or null for a name with no scene. */
export const blogArt = (name: string | undefined): string | null => name && scenes[name] ? scenes[name]() : null;
export const blogArtNames = Object.keys(scenes);
