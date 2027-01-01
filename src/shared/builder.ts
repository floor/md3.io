// The layout builder's model (the owner, 2027-01-01: components dropped into the scaffold, never at pixels). A layout is a
// tree: a scaffold has places, a place holds components or, in an app's pane, one more scaffold, which says what that part
// of the app is made of (a message with its bar and its answer). Material nests scaffolds one level deep
// (docs/components/scaffold.md, Nesting). Shared by the server, which writes it in every framework (src/server/builder.ts),
// and the browser, which edits it (src/client/builder).
//
// Where a component may go is M3's (read 2027-01-01):
//   bars, one pane or the full width, hold an app bar or a navigation bar   https://m3.material.io/foundations/layout/scaffold/bars
//   rails hold the navigation, toolbars and chat inputs                     https://m3.material.io/foundations/layout/scaffold/rails
//   panes hold the content, one to three of them by width                   https://m3.material.io/foundations/layout/scaffold/panes

/** The components a layout is built from, with the symbol (src/shared/icons.ts) that stands for each. */
export const PARTS = {
  'app-bar': { name: 'App bar', icon: 'tab' },
  navigation: { name: 'Navigation', icon: 'explore' },
  toolbar: { name: 'Toolbar', icon: 'moreHoriz' },
  list: { name: 'List', icon: 'table' },
  card: { name: 'Card', icon: 'image' },
  text: { name: 'Text', icon: 'textFields' },
  button: { name: 'Button', icon: 'add' },
  chips: { name: 'Chips', icon: 'category' },
  'text-field': { name: 'Text field', icon: 'keyboard' },
  switch: { name: 'Switch', icon: 'check' },
} as const;
export type PartId = keyof typeof PARTS;

export type Options = Record<string, string | boolean>;
/** A component in its place, with the options that were changed. */
export interface Piece { id: string; part: PartId; options: Options }
/** A scaffold, with what each of its places holds. */
export interface Frame { id: string; scaffold: ScaffoldId; places: Record<string, BuiltNode[]> }
export type BuiltNode = Piece | Frame;
export const isFrame = (node: BuiltNode): node is Frame => 'scaffold' in node;

/** A place of a scaffold. `many`: it holds several, one under the other. `pane`: of an app, it can hold a module instead. */
export interface Place { id: string; name: string; takes: readonly PartId[]; many?: boolean; pane?: boolean }
const CONTENT: readonly PartId[] = ['list', 'card', 'text', 'button', 'chips', 'text-field', 'switch'];
const pane = (id: string, name: string): Place => ({ id, name, takes: CONTENT, many: true, pane: true });
const TOP: Place = { id: 'top', name: 'Top bar', takes: ['app-bar'] };
// A bar on a compact window, a rail on a wider one: one place, which the scaffold swaps (`navigation="auto"`).
const NAVIGATION: Place = { id: 'navigation', name: 'Navigation', takes: ['navigation'] };
const BOTTOM_RAIL: Place = { id: 'bottom-rail', name: 'Bottom rail', takes: ['toolbar', 'text-field', 'button'] };

/** What a scaffold of the library starts with: components with their options, or a module. */
type Start = Readonly<Record<string, readonly (readonly [PartId, Options?] | { module: ModuleId })[]>>;
export interface Scaffold { name: string; kind: 'app' | 'module'; icon: string; layout: string; attributes?: Readonly<Record<string, string | true>>; places: readonly Place[]; start: Start }
type ModuleId = 'message' | 'form' | 'columns';
export type ScaffoldId = 'list-detail' | 'supporting-pane' | 'single-pane' | ModuleId;

/** The library: the frames of whole apps, M3's canonical layouts, and the modules a pane can be. */
export const SCAFFOLDS: Readonly<Record<ScaffoldId, Scaffold>> = {
  'list-detail': {
    name: 'List and detail', kind: 'app', icon: 'table', layout: 'list-detail', places: [TOP, NAVIGATION, pane('list', 'List'), pane('detail', 'Detail')],
    start: { top: [['app-bar', { title: 'Inbox' }]], navigation: [['navigation']], list: [['list', { listSet: 'inbox-threads' }]], detail: [{ module: 'message' }] },
  },
  'supporting-pane': {
    // Where the two no longer fit side by side, the supporting one goes under the main one.
    name: 'Supporting pane', kind: 'app', icon: 'article', layout: 'supporting-pane', attributes: { reflow: true }, places: [TOP, NAVIGATION, pane('main', 'Main'), pane('supporting', 'Supporting'), BOTTOM_RAIL],
    start: { top: [['app-bar', { title: 'Weekend trip' }]], navigation: [['navigation', { destinations: 'travel' }]], main: [['card'], ['text']], supporting: [['list', { count: '3' }]] },
  },
  'single-pane': {
    name: 'Single pane', kind: 'app', icon: 'smartphone', layout: 'single-pane', places: [TOP, NAVIGATION, pane('main', 'Main'), BOTTOM_RAIL],
    start: { top: [['app-bar', { title: 'Settings' }]], navigation: [['navigation', { destinations: 'travel' }]], main: [['switch'], ['switch', { label: 'Updates', supportingText: 'Once a week' }], ['button']] },
  },
  message: {
    name: 'Message', kind: 'module', icon: 'mail', layout: 'single-pane', places: [TOP, { ...pane('main', 'Content'), pane: false }, BOTTOM_RAIL],
    start: { top: [['app-bar', { title: 'Lunch on Friday?', actions: '2' }]], main: [['text'], ['button', { text: 'Reply', variant: 'tonal' }]], 'bottom-rail': [['text-field', { label: 'Message', supportingText: '' }]] },
  },
  form: {
    name: 'Form', kind: 'module', icon: 'edit', layout: 'single-pane', places: [TOP, { ...pane('main', 'Fields'), pane: false }, BOTTOM_RAIL],
    start: { top: [['app-bar', { title: 'New contact', actions: '0' }]], main: [['text-field'], ['text-field', { label: 'Email', supportingText: '' }], ['switch', { label: 'Add to favorites', supportingText: '' }]], 'bottom-rail': [['button', { text: 'Save' }]] },
  },
  columns: {
    name: 'Two columns', kind: 'module', icon: 'layers', layout: 'split-pane', places: [TOP, { ...pane('primary', 'First column'), pane: false }, { ...pane('secondary', 'Second column'), pane: false }],
    start: { primary: [['card']], secondary: [['list']] },
  },
};
export const scaffoldsOf = (kind: Scaffold['kind']) => (Object.keys(SCAFFOLDS) as ScaffoldId[]).filter(id => SCAFFOLDS[id].kind === kind);

/** Names for what is added: `n1`, `n2`… each new in its layout. */
export const ids = (used: Iterable<string> = []) => {
  let last = Math.max(0, ...[...used].map(id => Number(id.slice(1)) || 0));
  return () => `n${++last}`;
};
/** A scaffold of the library with what it starts with, or empty. */
export const startOf = (scaffold: ScaffoldId, next: () => string, empty = false): Frame => ({
  id: next(), scaffold,
  places: Object.fromEntries(SCAFFOLDS[scaffold].places.map(({ id }) => [id, empty ? [] : (SCAFFOLDS[scaffold].start[id] ?? []).map((one): BuiltNode =>
    'module' in one ? startOf(one.module, next) : { id: next(), part: one[0], options: { ...one[1] } })])),
});

// ---- Reading a layout ----

/** Where a node is: its scaffold, its place there, and its rank in it. */
export interface Spot { frame: Frame; place: Place; index: number; node: BuiltNode }
/** Every node of a layout but the app itself, in reading order. */
export const spotsOf = (frame: Frame): Spot[] => SCAFFOLDS[frame.scaffold].places.flatMap(place => (frame.places[place.id] ?? []).flatMap((node, index): Spot[] =>
  [{ frame, place, index, node }, ...(isFrame(node) ? spotsOf(node) : [])]));
export const spotOf = (layout: Frame, id: string) => spotsOf(layout).find(({ node }) => node.id === id);
export const nameOf = (node: BuiltNode) => isFrame(node) ? SCAFFOLDS[node.scaffold].name : PARTS[node.part].name;

/** What is being placed: a component, a module of the library, or a node that moves. */
export type Placed = { part: PartId } | { scaffold: ScaffoldId } | { move: string };
/** A place it can go to, and how many it holds. `replaces`: what is there gives way to it. */
export interface Target { frame: string; place: Place; name: string; holds: number; replaces?: string }
/** Every place of the layout that takes it, M3's rules above. */
export function targetsOf(layout: Frame, what: Placed): Target[] {
  const moved = 'move' in what ? spotOf(layout, what.move)?.node : undefined;
  const part = 'part' in what ? what.part : moved && !isFrame(moved) ? moved.part : undefined;
  const of = (frame: Frame, around: string): Target[] => SCAFFOLDS[frame.scaffold].places.flatMap((place): Target[] => {
    const held = frame.places[place.id] ?? [], inner = held.find(isFrame), name = `${around}${place.name}`;
    const own = { frame: frame.id, place, name, holds: held.length }, first = held[0];
    // A module fills its pane: a component goes in the module's own places.
    if (part) return [...(place.takes.includes(part) && !inner && !(moved && first === moved && !place.many) ? [{ ...own, ...(first && !place.many ? { replaces: nameOf(first) } : {}) }] : []), ...(inner ? of(inner, `${name} › `) : [])];
    return place.pane && !(moved && first === moved) ? [{ ...own, ...(first ? { replaces: held.length > 1 ? `${held.length} components` : nameOf(first) } : {}) }] : [];
  });
  return of(layout, '');
}

// ---- Changing it: each gives a new layout ----

const mapFrames = (frame: Frame, change: (frame: Frame) => Frame): Frame => {
  const next = change(frame);
  return { ...next, places: Object.fromEntries(Object.entries(next.places).map(([id, nodes]) => [id, nodes.map(node => isFrame(node) ? mapFrames(node, change) : node)])) };
};
const inPlace = (layout: Frame, frame: string, place: string, change: (nodes: BuiltNode[]) => BuiltNode[]) =>
  mapFrames(layout, one => one.id === frame ? { ...one, places: { ...one.places, [place]: change(one.places[place] ?? []) } } : one);

export const without = (layout: Frame, id: string) => mapFrames(layout, frame => ({ ...frame, places: Object.fromEntries(Object.entries(frame.places).map(([place, nodes]) => [place, nodes.filter(node => node.id !== id)])) }));
/** With a node in a place: before the one at `index`, or last. Where one alone fits, and for a module, it takes the place. */
export function withNode(layout: Frame, target: Pick<Target, 'frame' | 'place'>, node: BuiltNode, index?: number): Frame {
  const from = spotOf(layout, node.id), same = from && from.frame.id === target.frame && from.place.id === target.place.id;
  const at = index === undefined ? undefined : same && from.index < index ? index - 1 : index;
  return inPlace(from ? without(layout, node.id) : layout, target.frame, target.place.id, nodes =>
    !target.place.many || isFrame(node) ? [node] : at === undefined ? [...nodes, node] : [...nodes.slice(0, at), node, ...nodes.slice(at)]);
}
export const withOptions = (layout: Frame, id: string, options: Options) => mapFrames(layout, frame => ({ ...frame,
  places: Object.fromEntries(Object.entries(frame.places).map(([place, nodes]) => [place, nodes.map(node => node.id === id && !isFrame(node) ? { ...node, options } : node)])) }));

// ---- A layout from outside ----

/** The most a layout holds: past it, it is not one the builder made. */
const MOST = 60;
/** A layout as the browser sent it, checked whole: known scaffolds and components, each where it may be. Null otherwise. */
export function readLayout(source: unknown): Frame | null {
  const seen = new Set<string>();
  const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
  const named = (value: Record<string, unknown>) => {
    if (typeof value.id !== 'string' || !/^n\d{1,5}$/.test(value.id) || seen.has(value.id) || seen.size >= MOST) throw new Error('id');
    seen.add(value.id);
    return value.id;
  };
  const frame = (value: unknown, kind: Scaffold['kind']): Frame => {
    if (!record(value) || typeof value.scaffold !== 'string' || !Object.hasOwn(SCAFFOLDS, value.scaffold) || !record(value.places)) throw new Error('scaffold');
    const id = named(value), scaffold = value.scaffold as ScaffoldId, places = value.places;
    if (SCAFFOLDS[scaffold].kind !== kind) throw new Error('scaffold');
    return { id, scaffold, places: Object.fromEntries(SCAFFOLDS[scaffold].places.map(place => {
      const held = Object.hasOwn(places, place.id) ? places[place.id] : [];
      if (!Array.isArray(held) || (!place.many && held.length > 1)) throw new Error('place');
      const nodes = held.map((node: unknown): BuiltNode => {
        if (record(node) && 'scaffold' in node) { if (!place.pane || held.length > 1) throw new Error('module'); return frame(node, 'module'); }
        if (!record(node) || !place.takes.includes(node.part as PartId)) throw new Error('part');
        const options = record(node.options) ? node.options : {};
        return { id: named(node), part: node.part as PartId, options: Object.fromEntries(Object.entries(options).filter((entry): entry is [string, string | boolean] => ['string', 'boolean'].includes(typeof entry[1]))) };
      });
      return [place.id, nodes];
    })) };
  };
  try { return frame(source, 'app'); } catch { return null; }
}
