// What a factory's code is made of, as data: options, calls and markup, written as code the way a person would. Several
// alike beside each other (a library's albums) become one list of what differs, and one `map` of what they share.
import { expression, isField } from '../from-data';

/** A name or an expression, written as it is; `list` when it stands for several. */
export interface Code { kind: 'code'; code: string; list?: boolean }
/** A factory's call: the component, or its element where one is placed. */
export interface Call { kind: 'call'; factory: string; options: Options; element: boolean }
/** An element of the page's own, with what stands in it. */
export interface Markup { kind: 'markup'; tag: string; attrs: [string, Value | null][]; children: Value[] }
/** Several alike: what differs, by name, and the one they are made from. */
export interface Repeated { kind: 'repeated'; rows: Options[]; names: string[]; each: Value }
export interface Options { [name: string]: Value | undefined }
export type Value = string | number | boolean | Code | Call | Markup | Repeated | Value[] | Options;

export const code = (text: string, list = false): Code => ({ kind: 'code', code: text, ...(list ? { list } : {}) });
export const isList = (value: Value) => isCode(value) && !!value.list;
export const call = (factory: string, options: Options, element = true): Call => ({ kind: 'call', factory, options, element });
const VOID = new Set(['br', 'hr', 'img', 'input']);
const INLINE = new Set(['span', 'strong', 'em', 'b', 'i', 'small', 'a', 'code', 'br', 'abbr', 'time', 'u', 's', 'mark', 'kbd', 'sub', 'sup']);
const WIDTH = 120;

type Kind = Exclude<Value, string | number | boolean | Value[]>;
const isObject = (value: Value): value is Kind => typeof value === 'object' && !Array.isArray(value);
const kindOf = (value: Value): string => !isObject(value) ? Array.isArray(value) ? 'list' : typeof value : typeof value.kind === 'string' ? value.kind : 'options';
export const isMarkup = (value: Value): value is Markup => kindOf(value) === 'markup';
export const isCall = (value: Value): value is Call => kindOf(value) === 'call';
export const isCode = (value: Value): value is Code => kindOf(value) === 'code';
export const isRepeated = (value: Value): value is Repeated => kindOf(value) === 'repeated';
const entries = (options: Options) => Object.entries(options).filter((entry): entry is [string, Value] => entry[1] !== undefined);

// ---- Several alike ----

/** One value that stands for all, what differs in them taken out into the rows; null when they are not alike. */
function shared(values: readonly Value[], name: string, rows: Options[], around = ''): Value | null {
  const first = values[0]!, kind = kindOf(first);
  if (values.some(value => kindOf(value) !== kind)) return null;
  const leaf = (written: (value: Value) => string): Value => {
    const texts = values.map(written);
    if (texts.every(text => text === texts[0])) return first;
    // What two options have in common is named once.
    const known = Object.keys(rows[0]!).find(key => rows.every((row, at) => write(row[key]!) === texts[at]));
    // One of a list (`songs[0].element`) is named for it.
    const one = isCode(first) ? /^(\w+?)s?\[\d+\](?:\.element)?$/.exec(first.code)?.[1] : undefined;
    if (one) name = one;
    // `class` and `for` are words of the language.
    if (name === 'class' || name === 'for') name = name === 'class' ? 'className' : 'htmlFor';
    const longer = `${around}${name[0]!.toUpperCase()}${name.slice(1)}`;
    let key = known ?? (name in rows[0]! ? longer : name);
    for (let n = 2; !known && key in rows[0]!; n++) key = `${longer}${n}`;
    if (!known) rows.forEach((row, at) => { row[key] = values[at]!; });
    return code(key);
  };
  if (kind !== 'options' && kind !== 'call' && kind !== 'markup' && kind !== 'list') return isRepeated(first) ? null : leaf(write);
  if (kind === 'list') {
    const lists = values as Value[][];
    // Words or numbers are one thing each has, not a thing of each.
    if (lists.every(list => list.length && list.every(item => typeof item === 'string' || typeof item === 'number'))) return leaf(write);
    if (lists.some(list => list.length !== lists[0]!.length)) return null;
    const items = lists[0]!.map((_, at) => shared(lists.map(list => list[at]!), name, rows, around));
    return items.includes(null) ? null : items as Value[];
  }
  if (kind === 'call') {
    const calls = values as Call[], options = calls.every(one => one.factory === calls[0]!.factory) ? shared(calls.map(one => one.options), name, rows, around) : null;
    return options && { ...calls[0]!, options: options as Options };
  }
  if (kind === 'markup') {
    const all = values as Markup[], one = all[0]!;
    if (all.some(other => other.tag !== one.tag || other.attrs.length !== one.attrs.length || other.attrs.some(([attr], at) => attr !== one.attrs[at]![0]) || other.children.length !== one.children.length)) return null;
    const attrs = one.attrs.map(([attr, value], at): [string, Value | null] | null => {
      if (value === null) return [attr, null];
      const same = shared(all.map(other => other.attrs[at]![1]!), attr.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase()), rows, one.tag);
      return same === null ? null : [attr, same];
    });
    const children = one.children.map((_, at) => shared(all.map(other => other.children[at]!), 'text', rows, one.tag));
    return attrs.includes(null) || children.includes(null) ? null : { ...one, attrs: attrs as Markup['attrs'], children: children as Value[] };
  }
  // A switch some have on is off for the others.
  const on = [...new Set((values as Options[]).flatMap(options => entries(options).filter(([, value]) => value === true).map(([key]) => key)))];
  const some = new Set(on.filter(key => (values as Options[]).some(options => options[key] === undefined)));
  const all = (values as Options[]).map(options => ({ ...options, ...Object.fromEntries(on.filter(key => options[key] === undefined).map(key => [key, false])) })) as Options[], keys = [...entries(all[0]!).map(([key]) => key)].sort((a, b) => Number(some.has(a)) - Number(some.has(b)));
  if (all.some(options => entries(options).length !== keys.length || keys.some(key => options[key] === undefined))) return null;
  const made: Options = {};
  for (const key of keys) {
    const value = shared(all.map(options => options[key]!), key === 'content' && name !== 'content' ? String((all[0] as Options).type ?? key) : key, rows, name);
    if (value === null) return null;
    made[key] = value;
  }
  return made;
}

const nested = (value: Value): boolean => isObject(value) && !isCode(value);
/** The list with its runs of alike values made one each; a run of plain options says it best as it is. */
export function gathered(list: readonly Value[], name = 'item', least = 3): Value[] {
  const out: Value[] = [];
  for (let at = 0; at < list.length;) {
    let end = at, best: Repeated | null = null;
    while (++end <= list.length) {
      const run = list.slice(at, end), rows: Options[] = run.map(() => ({})), each = shared(run, name, rows);
      if (!each) break;
      best = { kind: 'repeated', rows, names: Object.keys(rows[0]!), each };
    }
    // Names alone are a list already.
    if (best && isCode(best.each)) best = null;
    // Nor do plain words, a paragraph each, gain from being data.
    if (best && isMarkup(best.each) && (!best.each.attrs.length || (/^(p|h\d)$/.test(best.each.tag) && best.each.attrs.every(([name]) => name === 'class'))) && best.each.children.every(child => typeof child === 'string' || isCode(child))) best = null;
    const flat = best && kindOf(best.each) === 'options' && !entries(best.each as Options).some(([, value]) => nested(value));
    if (best && best.rows.length >= least && best.names.length && !flat) { out.push(best); at += best.rows.length; } else out.push(list[at++]!);
  }
  return out;
}

// ---- Written as code ----

const text = (value: string) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
const key = (name: string) => /^[A-Za-z_$][\w$]*$/.test(name) ? name : text(name);
const pad = (block: string, by = '  ') => block.replace(/\n(?=.)/g, `\n${by}`);
const inTemplate = (value: string) => value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
const htmlText = (value: string) => inTemplate(value.replace(/&/g, '&amp;').replace(/</g, '&lt;'));

function group(open: string, items: readonly string[], close: string, space = '', width = WIDTH - 20): string {
  const line = `${open}${space}${items.join(', ')}${space}${close}`;
  if (!items.length) return `${open}${close}`;
  return line.length <= width && !line.includes('\n') ? line : `${open}\n  ${items.map(item => pad(item)).join(',\n  ')},\n${close}`;
}
const option = ([name, value]: [string, Value]) => isCode(value) && value.code === name ? name : `${key(name)}: ${write(value)}`;

/** Numbers that follow one another are counted, not listed. */
const counted = (values: readonly Value[]) => {
  const [from] = values;
  if (typeof from !== 'number' || values.length < 13 || values.some((value, at) => value !== from + at)) return null;
  return `Array.from({ length: ${values.length} }, (_, index) => ${from ? `${from} + ` : ''}index)`;
};
/** Many short words or numbers fill their lines. */
const packed = (values: readonly Value[]) => {
  if (values.length < 13 || values.some(value => typeof value !== 'string' && typeof value !== 'number')) return null;
  const lines = [''];
  for (const one of values.map(write)) lines.at(-1)!.length + one.length > WIDTH - 24 ? lines.push(`${one}, `) : lines[lines.length - 1] += `${one}, `;
  return `[\n${lines.map(line => `  ${line.trimEnd()}\n`).join('')}]`;
};

export function write(value: Value): string {
  if (typeof value === 'string') return isField(value) ? expression(value) : text(value);
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value)) return counted(value) ?? packed(value) ?? (value.length === 1 && (isRepeated(value[0]!) || isList(value[0]!)) ? write(value[0]!) : group('[', value.map(item => isRepeated(item) || isList(item) ? `...${write(item)}` : write(item)), ']'));
  if (isCode(value)) return value.code;
  if (isCall(value)) return `${value.factory}(${write(value.options)})${value.element ? '.element' : ''}`;
  if (isMarkup(value)) return `html\`${markupLines(value).length > 1 ? `\n  ${markupLines(value).join('\n  ')}\n` : markupLines(value)[0]}\``;
  if (isRepeated(value)) {
    const each = write(value.each);
    return `[\n${value.rows.map(row => `  ${pad(group('{', entries(row).map(option), '}', ' ', 160))},\n`).join('')}].map(({ ${value.names.join(', ')} }) => ${each.startsWith('{') ? `(${each})` : each})`;
  }
  return group('{', entries(value as Options).map(option), '}', ' ');
}

const attribute = ([name, value]: [string, Value | null]) => value === null ? ` ${name}` : ` ${name}="${typeof value === 'string' ? inTemplate(value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/\n/g, '&#10;')) : `\${${write(value)}}`}"`;
const flat = (value: Value): boolean => typeof value === 'string' || isCode(value) || (isMarkup(value) && INLINE.has(value.tag) && value.children.every(flat));
const inline = (value: Value): string => typeof value === 'string' ? htmlText(value) : isMarkup(value) ? `${opened(value)}${value.children.map(inline).join('')}${closed(value)}` : `\${${write(value)}}`;
const opened = ({ tag, attrs }: Markup) => `<${tag}${attrs.map(attribute).join('')}>`;
const closed = ({ tag }: Markup) => VOID.has(tag) ? '' : `</${tag}>`;
/** An element's lines: alone on one when it holds only words, else what it holds under it. */
function markupLines(markup: Markup): string[] {
  const words = markup.children.some(child => typeof child === 'string');
  if (markup.children.every(flat) && (words || markup.children.length < 2)) return [inline(markup)];
  return [opened(markup), ...markup.children.flatMap(child => isMarkup(child) ? markupLines(child) : inline(child).split('\n')).map(line => `  ${line}`), closed(markup)];
}
