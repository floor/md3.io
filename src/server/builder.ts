// The layout builder's server side (src/shared/builder.ts has its model): a layout as its live figure, as the markup the
// browser changes that figure with, and as its code in every framework, from the generator every example's code comes from.
// A component's options are the Playground's own (src/shared/content), a few of them, edited with material's controls
// (playground-panel.ts). The page is a Playground block with its builder on (src/client/playground/builder).
import { renderScaffold } from 'material/components/scaffold/server';
import { renderPlaygrounds } from '../client/playground/render';
import { PARTS, SCAFFOLDS, ids, isFrame, scaffoldsOf, startOf, type Frame, type Options, type PartId, type Piece, type ScaffoldId } from '../shared/builder';
import { components, elementConfig, initialComponentState, normalizeComponentState, type ComponentSlug } from '../shared/components';
import { choose, text, type ComponentState, type Control } from '../shared/content/types';
import { symbols } from '../shared/icons';
import { escape, m, type Attributes } from '../shared/markup';
import { elementOf, FRAMEWORK_LOGOS, orderedCodes } from './component-properties';
import { deviceStage } from './device-stage';
import { scaffoldStyles } from './element-styles';
import { navigationOf, type AppNavigation } from './modules/window';
import { materialControl } from './playground-panel';
import { sceneCodes } from './scene-code';
import { serverRender } from './server-render';

// ---- The components and their options ----

const DESTINATIONS: Record<string, AppNavigation> = {
  mail: { destinations: [['inbox', 'Mail', 'inbox'], ['chat', 'Chat', 'chatBubble'], ['meet', 'Meet', 'videocam']], action: ['Compose', 'edit'] },
  music: { destinations: [['home', 'Home', 'home'], ['albums', 'Albums', 'album'], ['radio', 'Radio', 'radio']], action: ['New playlist', 'playlistAdd'] },
  travel: { destinations: [['explore', 'Explore', 'explore'], ['trips', 'Trips', 'luggage'], ['saved', 'Saved', 'bookmark'], ['profile', 'Profile', 'person']], action: ['New trip', 'add'] },
};

/** A component of the Playground's: which of its options show here, those that start otherwise, and the choices left out:
 *  a drawing of the site's, or markup no element takes, which would not read as an app's own code. */
interface FromPlayground { slug: ComponentSlug; keys: readonly string[]; start?: Options; without?: readonly string[] }
/** One the builder writes itself. */
interface Own { controls: readonly Control[]; write: (options: ComponentState) => string }
const PARTS_OPTIONS: Record<PartId, FromPlayground | Own> = {
  'app-bar': { slug: 'app-bar', keys: ['title', 'type', 'actions'], start: { title: 'Title', leading: false } },
  navigation: {
    controls: [{ ...choose('destinations', 'Destinations', Object.keys(DESTINATIONS), 'mail', 'select'), labels: { mail: 'Mail', music: 'Music', travel: 'Travel' } }],
    write: ({ destinations }) => navigationOf('auto', DESTINATIONS[String(destinations)]!),
  },
  toolbar: { slug: 'toolbar', keys: ['actions', 'variant', 'color', 'items'], start: { elevated: false, toggles: false } },
  list: { slug: 'list', keys: ['listSet', 'variant', 'count', 'lines', 'supportingText', 'leading', 'trailing', 'dividers'], start: { first: false, overline: true }, without: ['image', 'video', 'control'] },
  card: { slug: 'card', keys: ['variant', 'title', 'subtitle', 'content', 'media', 'actions', 'clickable'] },
  text: {
    controls: [text('headline', 'Headline', 'The new place by the river'), text('body', 'Text', 'They keep a table until noon. Shall we meet there at half past twelve? I can book for four if Sam comes too.')],
    // Paragraphs: titles of the app, not of the page around it.
    write: ({ headline, body }) => `<div class="scaffold-text">${headline ? `<p class="scaffold-title">${escape(String(headline))}</p>` : ''}${body ? `<p>${escape(String(body))}</p>` : ''}</div>`,
  },
  button: { slug: 'button', keys: ['text', 'variant', 'size', 'icon', 'square', 'disabled'] },
  chips: { slug: 'chips', keys: ['type', 'icons', 'elevated', 'multiSelect', 'disabled'] },
  'text-field': { slug: 'text-field', keys: ['label', 'variant', 'type', 'icon', 'placeholder', 'supportingText', 'required', 'error', 'disabled'], start: { placeholder: '', supportingText: '' } },
  switch: { slug: 'switch', keys: ['label', 'supportingText', 'icons', 'checked', 'disabled'] },
};
/** The card's picture: a photograph, as an app's own. */
const PHOTO = 'https://picsum.photos/id/1037/640/360';
/** The longest text an option takes. */
const LONGEST = 400;
export const controlsOf = (part: PartId): Control[] => {
  const from = PARTS_OPTIONS[part];
  return 'controls' in from ? [...from.controls] : from.keys.map(key => {
    const control = (components[from.slug].controls as Control[]).find(one => one.key === key);
    if (!control) throw new Error(`${from.slug} has no option ${key}`);
    return from.without && control.options ? { ...control, options: control.options.filter(choice => !from.without!.includes(choice)) } : control;
  });
};
/** A component's whole state, from the options changed: those that do not show here stay as they start. */
export function stateOf({ part, options }: Pick<Piece, 'part' | 'options'>): ComponentState {
  const from = PARTS_OPTIONS[part];
  if ('controls' in from) return Object.fromEntries(from.controls.map(({ key, options: choices, initial }) => {
    const value = options[key];
    return [key, choices ? choices.find(choice => choice === value) ?? initial : typeof value === 'string' ? value.slice(0, LONGEST) : initial];
  }));
  const shown = Object.fromEntries(Object.entries(options).filter(([key, value]) => from.keys.includes(key) && !from.without?.includes(String(value))));
  return normalizeComponentState(from.slug, { ...initialComponentState(from.slug), ...from.start, ...shown });
}

/** Attributes as they are written in a tag, and on a markup's first element. */
const written = (attributes: Attributes) => m('x', attributes).slice('<m-x'.length, -'></m-x>'.length);
const withAttributes = (markup: string, attributes: Attributes) => markup.replace(/^<[\w-]+/, open => `${open}${written(attributes)}`);
const write = (piece: Piece): string => {
  const from = PARTS_OPTIONS[piece.part], state = stateOf(piece);
  if ('controls' in from) return from.write(state);
  const config = elementConfig(from.slug, state);
  // The factory's alone: no element takes them.
  if (from.slug === 'switch') { delete config.labelPosition; delete config.unselectedIcon; }
  // Under the app's bar, whose title is its first.
  if (from.slug === 'card') {
    config.header = { ...config.header as object, headingLevel: 2 };
    if (config.media) config.media = { src: PHOTO, alt: 'Half Dome at sunrise', position: 'top' };
  }
  return elementOf(from.slug, config).markup.trim();
};

// ---- A layout ----

/** How a layout is written: its scaffolds, drawn or not, and whether its parts have the names the browser finds them by. */
interface Writing { scaffold: (attributes: Record<string, string | true>, content: string) => string; named: boolean }
/** Back shows where the detail stands alone; the script says when (data/scenes/open-pane.js). */
const back = (slot?: string) => m('icon-button', { slot, icon: symbols.arrowBack, 'icon-directional': true, 'aria-label': 'Back to the list', 'data-scaffold-back': true, hidden: true });

function writeFrame(frame: Frame, writing: Writing, attributes: Record<string, string | true> = {}, returns = false): string {
  const scaffold = SCAFFOLDS[frame.scaffold];
  const named = (values: Attributes) => writing.named ? values : {};
  const bar = frame.places.top?.[0];
  const content = scaffold.places.map(({ id, name: _, many }) => {
    const nodes = frame.places[id] ?? [], [first] = nodes, goesBack = returns || (scaffold.kind === 'app' && frame.scaffold === 'list-detail' && id === 'detail');
    if (first && isFrame(first)) return writeFrame(first, writing, { slot: id, class: 'scaffold-pane' }, goesBack);
    const pieces = (nodes as Piece[]).map(piece => ({ piece, markup: write(piece) }));
    if (id === 'navigation') return first ? pieces[0]!.markup.replace(/<m-navigation-(?:bar|rail)(?= )/g, open => `${open}${written(named({ 'data-node': first.id }))}`) : '';
    if (id === 'top') return pieces.map(({ piece, markup }) => withAttributes(returns ? markup.replace('>', () => `>${back('leading')}`) : markup, { slot: 'top', ...named({ 'data-node': piece.id }) })).join('');
    const held = pieces.map(({ piece, markup }) => withAttributes(markup, named({ 'data-node': piece.id }))).join('');
    if (!many) return first ? `<div slot="${id}" class="scaffold-rail"${written(named({ 'data-place': id }))}>${held}</div>` : '';
    // A detail with no bar of its own has Back over what it holds.
    const alone = goesBack && !(returns && bar) && ['detail', 'main', 'primary'].includes(id) ? back() : '';
    return `<div slot="${id}" class="scaffold-pane scaffold-stack"${written({ ...(frame.scaffold === 'list-detail' && id === 'list' ? { 'data-opens-detail': true } : {}), ...named({ 'data-place': id }) })}>${alone}${held}</div>`;
  }).join('');
  const two = scaffold.places.filter(({ id }) => !['top', 'navigation', 'bottom-rail', 'main'].includes(id) || (id === 'main' && scaffold.layout === 'supporting-pane'));
  return writing.scaffold({
    ...attributes, layout: scaffold.layout, ...scaffold.attributes, ...(frame.places.navigation?.length ? { navigation: 'auto' } : {}),
    ...Object.fromEntries(two.map(({ id, name }) => [`${id}-label`, name])),
    ...(writing.named ? { 'data-node': frame.id, 'data-frame': '' } : {}),
  }, content);
}
const writeLayout = (layout: Frame, writing: Writing) =>
  `<div class="property-app-window"${layout.scaffold === 'list-detail' ? ' data-pane-app' : ''}>${writeFrame(layout, writing)}</div>`;

/** The figure, drawn whole for the first paint. */
const figureOf = (layout: Frame) => serverRender(writeLayout(layout, { named: true, scaffold: (attributes, content) =>
  renderScaffold(Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name, value === true ? '' : value])), content, scaffoldStyles) }));
/** The same as elements, which the browser changes its figure with. */
const markupOf = (layout: Frame) => writeLayout(layout, { named: true, scaffold: (attributes, content) => m('scaffold', attributes, content) });
/** The layout's code in every framework: an app of material's scaffold, as written by hand. */
export const layoutCodes = (layout: Frame) => {
  const tree = writeLayout(layout, { named: false, scaffold: (attributes, content) => m('scaffold', attributes, content) });
  return sceneCodes({ markup: tree, html: tree, vanilla: '', draw: () => '' });
};
const statesOf = (frame: Frame): Record<string, ComponentState> => Object.fromEntries(Object.values(frame.places).flat().flatMap(node =>
  isFrame(node) ? Object.entries(statesOf(node)) : [[node.id, stateOf(node)]]));

// ---- What the browser asks for ----

/** The last answers, by what was asked: a layout is asked for again on every undo. */
const answers = new Map<string, string>();
const KEPT = 100;
const kept = (key: string, make: () => unknown) => {
  const answer = answers.get(key) ?? JSON.stringify(make());
  answers.delete(key);
  answers.set(key, answer);
  if (answers.size > KEPT) answers.delete(answers.keys().next().value!);
  return answer;
};
/** A changed layout, for its figure: its markup, and each component's whole state, for the panel. */
export const layoutAnswer = (layout: Frame) => kept(`figure ${JSON.stringify(layout)}`, () => ({ markup: markupOf(layout), states: statesOf(layout) }));
/** Its code, as a Playground's code view takes it. */
export const layoutCodeAnswer = (layout: Frame) => kept(`code ${JSON.stringify(layout)}`, () => ({ codes: orderedCodes(layoutCodes(layout)) }));
export const LAYOUT_API = '/api/layout/', LAYOUT_CODE_API = '/api/layout-code/';
/** The longest layout asked for, as JSON: more than its most components with their texts as they start. */
export const LONGEST_LAYOUT = 12_000;

// ---- The page ----

const icon = (name: string) => symbols[name as keyof typeof symbols];
const add = (what: Attributes, name: string, symbol: string) => m('button', { variant: 'outlined', size: 'xs', icon: icon(symbol), ...what }, name);
/** Over the figure: the app's scaffold, the components and the modules to add, and the steps back. */
const palette = (layout: Frame) => serverRender(`<div class="playground__builder-row">`
  + m('select', { class: 'playground__builder-scaffold', variant: 'outlined', density: 'compact', 'menu-density': '0', 'aria-label': 'The app’s scaffold', value: layout.scaffold, 'data-builder-app': true },
    scaffoldsOf('app').map(id => m('select-option', { value: id }, SCAFFOLDS[id].name)).join(''))
  + `<span class="playground__builder-steps">${([['undo', 'Undo'], ['redo', 'Redo'], ['clear', 'Empty the layout']] as const).map(([does, label]) =>
    m('icon-button', { variant: 'standard', size: 's', icon: icon(does === 'clear' ? 'delete' : does), 'aria-label': label, 'data-builder-does': does, disabled: does !== 'clear' })).join('')}</span></div>`
  + `<div class="playground__builder-row" role="group" aria-label="Components">${(Object.keys(PARTS) as PartId[]).map(id => add({ 'data-add-part': id }, PARTS[id].name, PARTS[id].icon)).join('')}</div>`
  + `<div class="playground__builder-row" role="group" aria-label="Scaffolds for a pane"><span class="playground__builder-label" aria-hidden="true">In a pane</span>${scaffoldsOf('module').map(id => add({ 'data-add-scaffold': id, variant: 'tonal' }, SCAFFOLDS[id].name, SCAFFOLDS[id].icon)).join('')}</div>`);

/** A control as elements alone: the panel is made in the browser, one component's at a time. */
const undrawn = (markup: string) => new HTMLRewriter().on('template[shadowrootmode], link, style', { element(element) { element.remove(); } }).transform(markup);
const optionRows = (part: PartId) => {
  const rows = undrawn(controlsOf(part).map(control => materialControl(control, 'builder')).join(''));
  // The Playground's texts are names; the builder's own are paragraphs.
  return 'controls' in PARTS_OPTIONS[part] ? rows.replaceAll(' maxlength="80"', ` maxlength="${LONGEST}"`) : rows;
};
/** Beside it: what the layout holds, where the component picked up can go, or the options of the one chosen. */
const panel = (layout: Frame) => '<div class="playground__builder-head"><p class="playground__builder-title" tabindex="-1" data-builder-title>Layout</p></div>'
  + '<div class="playground__builder-body" data-builder-body></div><p class="playground__builder-status" role="status" data-builder-status></p>'
  + (Object.keys(PARTS) as PartId[]).map(id => `<template data-options-of="${id}">${optionRows(id)}</template>`).join('')
  + `<template data-builder-markup>${markupOf(layout)}</template>`
  + `<script type="application/json" data-builder-state>${JSON.stringify({
    layout, states: statesOf(layout), api: { layout: LAYOUT_API, code: LAYOUT_CODE_API },
    icons: Object.fromEntries([...Object.values(PARTS).map(part => part.icon), ...Object.values(SCAFFOLDS).map(scaffold => scaffold.icon), 'arrowBack', 'arrowUpward', 'arrowDownward', 'delete', 'add', 'layers'].map(name => [name, icon(name)])),
  }).replace(/</g, '\\u003c')}</script>`;

/** The address of a layout's answer. */
const asked = (api: string, layout: Frame) => `${api}?layout=${encodeURIComponent(JSON.stringify(layout))}`;
/** The Builder page: a Playground whose figure is a layout on a device, with its builder on. */
export function builderPage(scaffold: ScaffoldId = 'list-detail'): { html: string } {
  const layout = startOf(scaffold, ids());
  return { html: renderPlaygrounds({
    id: 'builder', slug: 'scaffold', frameworks: FRAMEWORK_LOGOS(),
    values: [{
      key: 'layout', name: 'layout', staged: 'still', tools: { mode: { at: 'top-start' } }, builder: { palette: palette(layout), panel: panel(layout) },
      figure: deviceStage({ content: 'layout', title: 'Your layout', devices: ['phone', 'tablet', 'desktop'], device: 'desktop', height: 640 }, { markup: figureOf(layout) }),
      codeUrl: asked(LAYOUT_CODE_API, layout), codeFrameworks: FRAMEWORK_LOGOS().map(({ id }) => id),
    }],
  }) };
}
