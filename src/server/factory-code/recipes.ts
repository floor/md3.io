// How each component of a scene is made by its factory. An attribute's option is material's own word for it (its element's
// definition: `ssr`'s and the browser's `m-card` read the same one), so an option renamed there is renamed here; a recipe
// adds what an element does with its children and its slots. A component without a recipe keeps its scene in elements.
import { elements } from 'material/elements';
import { segmentedButtonElement } from 'material/components/segmented-button/element';
import { unescape, type Element, type Node } from '../authored-html';
import { gathered, type Options, type Value } from './values';

interface Attribute { type?: string; config?: string }
const SPECS = new Map([...Object.values(elements), segmentedButtonElement].map(({ spec }) => [`m-${spec.name}`, spec as unknown as { attributes: Record<string, Attribute> }]));

/** What a recipe asks of the scene around it. */
export interface Maker {
  /** An icon's constant, or the text as it is. */
  value: (text: string) => Value;
  /** Nodes as elements to place: components from their factories, the rest as markup. */
  placed: (nodes: readonly Node[]) => Value[];
  /** The same as one element, in one of its own when there are several. */
  one: (nodes: readonly Node[], name: string) => Value;
}
export interface Made {
  options: Options;
  /** Calls on the component once it is made (an app bar's buttons). */
  then?: [method: string, value: Value][];
  /** Calls that need it on the page first (a menu that starts open). */
  shown?: string[];
}
export interface Recipe {
  factory: string;
  /** Where it is imported from, when not from `material`. */
  from?: string;
  /** Its root's class, when not `mtrl-` and its name. */
  root?: string;
  make: (element: Element, maker: Maker) => Made;
}

/** What a component does here has no factory option yet: its scene stays in elements. */
export class NoFactoryYet extends Error {}

const isElement = (node: Node): node is Element => typeof node !== 'string';
export const attr = (element: Element, name: string) => { const found = element.attrs.find(([key]) => key === name); return found && (found[1] === null ? '' : unescape(found[1])); };
const has = (element: Element, name: string) => element.attrs.some(([key]) => key === name);
const slotted = (element: Element, slot: string) => element.children.filter((child): child is Element => isElement(child) && attr(child, 'slot') === slot);
const unslotted = (element: Element) => element.children.filter(child => typeof child === 'string' ? child.trim() : !has(child, 'slot'));
export const wordsOf = (element: Element): string => unescape(element.children.map(child => typeof child === 'string' ? child : wordsOf(child)).join('')).replace(/\s+/g, ' ').trim();
/** An element's name in the code: its class's last word. */
const nameOf = (element: Element) => camel((attr(element, 'class') ?? 'content').split(' ')[0]!.split('__').at(-1)!);
const camel = (name: string) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());

/** The element's attributes as options, by material's own names for them. */
function own(element: Element, maker: Maker, renamed: Record<string, string> = {}): Options {
  const known = SPECS.get(element.tag)?.attributes ?? {}, options: Options = {};
  for (const [name, raw] of element.attrs) {
    if (/^(slot|class|style|id|data-.*)$/.test(name)) continue;
    const { type, config } = known[name] ?? {}, option = renamed[name] ?? config;
    if (!option) throw new NoFactoryYet(`${element.tag}: no option for ${name}`);
    const value = raw === null ? '' : unescape(raw);
    options[option] = type?.startsWith('boolean') ? value !== 'false' : type === 'number' ? Number(value) : maker.value(value);
  }
  return options;
}
/** An attribute that turns off what the factory has on (`no-drag-handle`: `dragHandle: false`). */
const off = (options: Options, ...names: [none: string, option: string][]) => {
  for (const [none, name] of names) if (options[none]) { delete options[none]; options[name] = false; }
  return options;
};
const first = (options: Options, ...names: string[]): Options => ({ ...Object.fromEntries(names.filter(name => options[name] !== undefined).map(name => [name, options[name]])), ...options });

/** One whose attributes are all its options, with its words where it has them. */
const plain = (factory: string, words?: string): Recipe => ({ factory, make: (element, maker) => ({ options: { ...(words && wordsOf(element) ? { [words]: wordsOf(element) } : {}), ...own(element, maker) } }) });

/** What stands at an item's side: an icon, a photo, a text, or a control of its own. */
const side = (item: Element, at: 'leading' | 'trailing', maker: Maker): Value | undefined => {
  const control = slotted(item, at);
  if (control.length) return { type: 'control', content: maker.one(control, 'control') };
  for (const type of ['icon', 'text', 'avatar', 'image']) {
    const content = attr(item, `${at}-${type}`);
    if (content === undefined) continue;
    return type === 'image' ? { type, content: maker.one([{ tag: 'img', attrs: [['src', content], ['alt', '']], children: [] }], 'image') }
      : { type, content: maker.value(content), ...(has(item, `${at}-${type}-directional`) ? { directional: true } : {}) };
  }
  return undefined;
};
/** A list's row, as its factory takes it. */
export const listItem = (item: Element, maker: Maker): Options => {
  const kind = attr(item, 'kind'), id = attr(item, 'value') ?? attr(item, 'data-for');
  return { ...(kind ? { kind } : {}), ...(id ? { id } : {}), headline: attr(item, 'headline') ?? wordsOf(item), overline: attr(item, 'overline'), supportingText: attr(item, 'supporting-text'),
    leading: side(item, 'leading', maker), trailing: side(item, 'trailing', maker), ...(has(item, 'disabled') ? { disabled: true } : {}) };
};
const items = (element: Element, tag: string, make: (item: Element) => Options) => gathered(element.children.filter((child): child is Element => isElement(child) && child.tag === tag).map(make));

const card: Recipe = { factory: 'createCard', make(element, maker) {
  const { headline, subhead, headingLevel, ariaLabel, actionsAlign, ...rest } = own(element, maker);
  const [media] = slotted(element, 'media'), actions = slotted(element, 'actions'), body = unslotted(element);
  if (['avatar', 'header-action', 'header-icon', 'headline', 'subhead'].some(slot => slotted(element, slot).length)) throw new NoFactoryYet('m-card: a header of its own');
  const lone = body.length === 1 && isElement(body[0]!) && body[0].tag === 'p' && !body[0].attrs.length ? wordsOf(body[0]) : undefined;
  return { options: { ...rest, ...(ariaLabel ? { aria: { label: ariaLabel } } : {}),
    ...(headline || subhead ? { header: { title: headline, subtitle: subhead, headingLevel } } : {}),
    ...(media ? { media: media.tag === 'img' ? { src: attr(media, 'src')!, alt: attr(media, 'alt') ?? '' } : { element: maker.one([media], 'media') } } : {}),
    ...(body.length ? { content: lone ? { text: lone } : { children: body.length === 1 && isElement(body[0]!) ? [maker.one(body, nameOf(body[0]))] : maker.placed(body) } } : {}),
    ...(actions.length ? { actions: { actions: maker.placed(actions), align: actionsAlign ?? 'end' } } : {}) } };
} };

/** A sheet: modal or beside the page, its title, and what it holds as one element. */
const sheet = (factory: string): Recipe => ({ factory, make(element, maker) {
  const { modal, headline, ...rest } = off(own(element, maker, { variant: 'variant', 'aria-label': 'ariaLabel' }), ['noDragHandle', 'dragHandle'], ['noCloseButton', 'closeButton'], ['noCloseOnScrimClick', 'closeOnScrimClick'], ['noCloseOnEscape', 'closeOnEscape']);
  if (has(element, 'open') || has(element, 'expanded')) throw new NoFactoryYet(`${element.tag}: open from the start`);
  return { options: { variant: modal || rest.variant === 'modal' ? 'modal' : 'standard', title: headline, ...rest, content: maker.one(unslotted(element), 'content') } };
} });

const NUMBERS = new Set(['two-pane-min-width', 'fixed-pane-width', 'pane-width', 'extra-width']);
const REGIONS = ['top', 'leading', 'top-rail', 'bottom-rail', 'trailing', 'bottom'];
const scaffold: Recipe = { factory: 'createScaffold', from: 'material/components/scaffold', make(element, maker) {
  const settings: Options = {}, labels: Options = {}, panes: Options = {}, regions: Options = {};
  for (const [name, raw] of element.attrs) {
    if (/^(slot|class|style|id|data-.*)$/.test(name)) continue;
    const value = raw === null ? true : NUMBERS.has(name) ? Number(raw) : unescape(raw);
    if (name.endsWith('-label') && name !== 'handle-label') labels[camel(name.slice(0, -6))] = value; else settings[camel(name)] = value;
  }
  for (const child of element.children) {
    if (!isElement(child)) continue;
    const slot = attr(child, 'slot') ?? 'main';
    (REGIONS.includes(slot) ? regions : panes)[camel(slot)] = maker.one([child], camel(slot));
  }
  return { options: { ...settings, ...regions, panes, ...(Object.keys(labels).length ? { labels } : {}) } };
} };

const appBar: Recipe = { factory: 'createTopAppBar', root: 'mtrl-top-app-bar', make(element, maker) {
  const { 'no-scroll': _, ...options } = own(element, maker, { 'no-scroll': 'no-scroll' });
  if (slotted(element, 'image').length) throw new NoFactoryYet('m-app-bar: an image');
  const buttons = (slot: 'leading' | 'trailing', method: string) => slotted(element, slot).map((child): [string, Value] => [method, maker.one([child], slot)]);
  return { options: { ...options, ...(has(element, 'no-scroll') ? { scrollable: false } : {}) }, then: [...buttons('leading', 'addLeadingElement'), ...buttons('trailing', 'addTrailingElement')] };
} };

export const RECIPES: Record<string, Recipe> = {
  'm-scaffold': scaffold,
  'm-app-bar': appBar,
  'm-button': plain('createButton', 'text'),
  'm-icon-button': plain('createIconButton'),
  'm-fab': plain('createFab'),
  'm-extended-fab': plain('createExtendedFab', 'text'),
  'm-checkbox': { factory: 'createCheckbox', make: (element, maker) => ({ options: { label: wordsOf(element) || undefined, ...own(element, maker, { label: 'label' }) } }) },
  'm-text-field': plain('createTextField'),
  'm-card': card,
  'm-bottom-sheet': sheet('createBottomSheet'),
  'm-list': { factory: 'createList', make(element, maker) {
    const { selection = 'single', selectedValue, ...options } = own(element, maker);
    return { options: { ...options, ...(selection === 'none' ? { trackSelection: false } : { trackSelection: true, multiSelect: selection === 'multiple' }), ...(selectedValue ? { initialSelection: [selectedValue] } : {}),
      items: items(element, 'm-list-item', item => listItem(item, maker)) } };
  } },
  'm-fab-menu': { factory: 'createFabMenu', make(element, maker) {
    const { open: _, ...options } = own(element, maker, { open: 'open' });
    return { options: { ...first(options, 'icon', 'ariaLabel'), items: items(element, 'm-fab-menu-item', item => ({ id: attr(item, 'value') ?? wordsOf(item), text: attr(item, 'label') ?? wordsOf(item), ...(has(item, 'icon') ? { icon: maker.value(attr(item, 'icon')!) } : {}) })) },
      ...(has(element, 'open') ? { shown: ['open'] } : {}) };
  } },
};
