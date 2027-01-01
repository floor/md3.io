// What the recipes share: reading an element, and its attributes as its factory's options.
import { elements } from 'material/elements';
import { segmentedButtonElement } from 'material/components/segmented-button/element';
import { unescape, type Element, type Node } from '../../authored-html';
import { eachOf, isEach } from '../../from-data';
import { code, gathered, write, type Code, type Options, type Value } from '../values';

interface Attribute { type?: string; config?: string }
const SPECS = new Map([...Object.values(elements), segmentedButtonElement].map(({ spec }) => [`m-${spec.name}`, spec as unknown as { attributes: Record<string, Attribute> }]));

/** What a recipe asks of the scene around it. */
export interface Maker {
  /** An icon's constant, or the text as it is. */
  value: (text: string) => Value;
  /** Nodes as elements to place: components from their factories, the rest as markup. */
  placed: (nodes: readonly Node[]) => Value[];
  /** The same as one element, in one of its own when there are several, with these attributes. */
  one: (nodes: readonly Node[], name: string, attrs?: [string, Value | null][]) => Value;
  /** The element with this id, made before; none when the scene has no such id (a script names it at each press). */
  byId: (id: string) => Code | undefined;
  /** Whether a script of the scene takes this element by a name of its own. */
  isNamed: (element: Element) => boolean;
  /** A factory's name to import, beside the one the recipe makes. */
  take: (name: string, from: string) => void;
  /** A row's own facts (`data-price="2"`), those the scene's scripts read. */
  facts: (element: Element) => Options;
}
export interface Made {
  options: Options;
  /** Lines on the component once it is made; `$` is its name. */
  then?: [line: string, value?: Value][];
  /** Calls that need it on the page first (a menu that starts open). */
  shown?: string[];
}
export interface Recipe {
  factory: string;
  /** Where it is imported from, when not from `material`. */
  from?: string;
  /** Its root's class, when not `mtrl-` and its name. */
  root?: string;
  /** It attaches itself to the page: nothing of it stands in the markup. */
  floats?: boolean;
  /** Its factory has no option for a class of the page's. */
  classless?: boolean;
  make: (element: Element, maker: Maker) => Made;
}

/** What a component does here has no factory option yet: its scene stays in elements. */
export class NoFactoryYet extends Error {}

export const isElement = (node: Node): node is Element => typeof node !== 'string';
export const attr = (element: Element, name: string) => { const found = element.attrs.find(([key]) => key === name); return found && (found[1] === null ? '' : unescape(found[1])); };
export const has = (element: Element, name: string) => element.attrs.some(([key]) => key === name);
export const slotted = (element: Element, slot: string) => element.children.filter((child): child is Element => isElement(child) && attr(child, 'slot') === slot);
export const unslotted = (element: Element) => element.children.filter(child => typeof child === 'string' ? child.trim() : !has(child, 'slot'));
export const wordsOf = (element: Element): string => unescape(element.children.map(child => typeof child === 'string' ? child : wordsOf(child)).join('')).replace(/\s+/g, ' ').trim();
export const camel = (name: string) => name.replace(/[-_]+(\w)/g, (_, letter: string) => letter.toUpperCase());

/** What the scene sees to on any component, whatever its factory: its place, its class, its hooks, what a page adds. */
const PAGE = /^(slot|class|style|id|hidden|data-.*)$/;
/** An `aria-` attribute the element passes on, that its factory has no option for. */
export const passedOn = (element: Element, name: string) => name.startsWith('aria-') && !SPECS.get(element.tag)?.attributes[name]?.config;

/** The element's attributes as options, by material's own names for them; `renamed` where the factory has another. */
export function own(element: Element, maker: Maker, renamed: Record<string, string> = {}): Options {
  const known = SPECS.get(element.tag)?.attributes ?? {}, options: Options = {};
  for (const [name, raw] of element.attrs) {
    if (PAGE.test(name)) continue;
    const { type, config } = known[name] ?? {}, option = renamed[name] ?? config ?? (name === 'name' || (name === 'type' && known.type) ? name : undefined);
    if (option === '') continue;
    if (!option && passedOn(element, name)) continue;
    if (!option) throw new NoFactoryYet(`${element.tag}: no option for ${name}`);
    const value = raw === null ? '' : unescape(raw);
    options[option] = type?.startsWith('boolean') ? value !== 'false' : type === 'number' ? Number(value) : maker.value(value);
  }
  return options;
}
/** An attribute that turns off what the factory has on (`no-drag-handle`: `dragHandle: false`). */
export const off = (options: Options, ...names: [none: string, option: string][]) => {
  for (const [none, name] of names) if (options[none] !== undefined) { delete options[none]; options[name] = false; }
  return options;
};
/** What names a component comes first. */
export const first = (options: Options, ...names: string[]): Options => ({ ...Object.fromEntries(names.filter(name => options[name] !== undefined).map(name => [name, options[name]])), ...options });

/** One whose attributes are all its options, with its words where it has them. */
export const plain = (factory: string, words?: string, renamed?: Record<string, string>): Recipe => ({ factory, make: (element, maker) => ({ options: { ...(words && wordsOf(element) ? { [words]: wordsOf(element) } : {}), ...own(element, maker, renamed) } }) });
/** Rows from the data: the list's items are its entries, each as one row says. */
const rowsOf = (element: Element, make: (item: Element, index: number) => Options): Value[] | undefined => {
  const each = element.children.find(isEach);
  if (!each) return undefined;
  const { of, as, row } = eachOf(each);
  return [code(`${of}.map((${as}) => (${write(make(row, 0))}))`, true)];
};
/** An element's declared children as its factory's list. */
export const items = (element: Element, tag: string, make: (item: Element, index: number) => Options) => rowsOf(element, make) ?? gathered(element.children.filter((child): child is Element => isElement(child) && child.tag === tag).map(make));
/** Whether an item says so. */
export const flag = (item: Element, name: string, option = name): Options => has(item, name) ? { [option]: true } : {};
export const icon = (item: Element, maker: Maker, name = 'icon', option = 'icon'): Options => attr(item, name) ? { [option]: maker.value(attr(item, name)!), ...flag(item, `${name}-directional`, `${option}Directional`) } : {};
