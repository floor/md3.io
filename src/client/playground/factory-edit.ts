// The JavaScript code's edits, read as data only and applied to the preview like the Web Components code's
// (the owner, 2026-12-15: editing `createSlider({ … })` in the code view shows in the preview). Each
// `createX({ … })` call's object literal is parsed — numbers, strings, booleans, null, arrays, plain objects,
// and the icons the code imports — never evaluated — and mapped to the element markup the Web Components
// code is generated from (frameworkCode('html', …)), with what its module script sets (icons, indeterminate)
// folded in as attributes, as the Overview figures are built (elementOf, src/server/component-properties.ts).
// What the reader cannot take is refused with a reason; the preview stays as it was.
import { appRef, frameworkCode, type ElementMeta } from '../../shared/frameworks';
import { symbolByFile } from '../../shared/icons';

/** What reading the code gave: the element markup of its factory calls and their count, or the refusal's reason. */
export type FactoryCode = { markup: string; calls: number } | { reason: string };

/** One refusal, thrown while reading: its message names what the code has that the reader cannot take. */
class Refused extends Error {}
function refuse(reason: string): never {
  throw new Refused(reason);
}

/** A component the code itself made, named where a group takes it (`fields: [street, city]`). */
class Made { constructor(readonly name: string) {} }
/** The first name of a made component in a value, where none can stand. */
const madeIn = (value: unknown): string | undefined => value instanceof Made ? value.name
  : value && typeof value === 'object' ? Object.values(value).map(madeIn).find(name => name !== undefined) : undefined;

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const escapeAttribute = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Blank space and comments, skipped. */
const skipBlank = (text: string, from: number): number => {
  let pos = from;
  for (;;) {
    while (pos < text.length && /\s/.test(text[pos]!)) pos++;
    if (text[pos] === '/' && text[pos + 1] === '/') {
      const end = text.indexOf('\n', pos);
      if (end < 0) return text.length;
      pos = end;
      continue;
    }
    if (text[pos] === '/' && text[pos + 1] === '*') {
      const end = text.indexOf('*/', pos + 2);
      if (end < 0) return text.length;
      pos = end + 2;
      continue;
    }
    return pos;
  }
};

/** A quoted string's value, with the escapes the generated code writes. */
const readString = (text: string, start: number): { value: string; end: number } => {
  const quote = text[start]!;
  let pos = start + 1;
  let value = '';
  for (;;) {
    if (pos >= text.length) refuse('a syntax error');
    const c = text[pos]!;
    if (c === quote) return { value, end: pos + 1 };
    if (c === '\\') {
      const next = text[pos + 1];
      if (next === 'n') value += '\n';
      else if (next === 't') value += '\t';
      else if (next === 'r') value += '\r';
      else if (next === 'u') {
        const hex = text.slice(pos + 2, pos + 6);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) refuse('a syntax error');
        value += String.fromCharCode(parseInt(hex, 16));
        pos += 4;
      } else if (next === quote || next === '\\' || next === '/' || next === '`' || next === '$') value += next!;
      else refuse('a syntax error');
      pos += 2;
      continue;
    }
    value += c;
    pos++;
  }
};

/** A value the reader takes: see the file's head. Anything else refuses. */
const readValue = (text: string, start: number, icons: ReadonlyMap<string, string>, locals: ReadonlySet<string>): { value: unknown; end: number } => {
  const pos = skipBlank(text, start);
  const c = text[pos]!;
  if (c === '{') return readObject(text, pos, icons, locals);
  if (c === '[') return readArray(text, pos, icons, locals);
  if (c === '\'' || c === '"') return readString(text, pos);
  if (c === '`') {
    // A template literal without ${} is a string; one with it names a value the reader cannot take.
    let at = pos + 1;
    let value = '';
    for (;;) {
      if (at >= text.length) refuse('a syntax error');
      const t = text[at]!;
      if (t === '`') return { value, end: at + 1 };
      if (t === '\\' && (text[at + 1] === '`' || text[at + 1] === '$')) { value += text[at + 1]!; at += 2; continue; }
      if (t === '$' && text[at + 1] === '{') refuse('a template literal with ${…}');
      value += t;
      at++;
    }
  }
  if (c === '(') refuse('a function value');
  const number = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(pos));
  if (number && !/^[\w$]/.test(text[pos + number[0].length] ?? '')) return { value: Number(number[0]), end: pos + number[0].length };
  const word = /^[A-Za-z_$][\w$]*/.exec(text.slice(pos));
  if (!word) refuse('a syntax error');
  const end = pos + word[0]!.length;
  if (text[end] === '(' || word[0] === 'function') refuse('a function value');
  if (word[0] === 'true') return { value: true, end };
  if (word[0] === 'false') return { value: false, end };
  if (word[0] === 'null') return { value: null, end };
  const icon = icons.get(word[0]!);
  if (icon !== undefined) return { value: icon, end };
  const member = /^\.([\w$]+)/.exec(text.slice(end));
  // An element the code itself made (`anchor: trigger.element`): as the generated code writes it.
  if (member?.[1] === 'element' && locals.has(word[0]!) && text[end + '.element'.length] !== '(') {
    return { value: appRef(`${word[0]}.element`), end: end + '.element'.length };
  }
  if (member) refuse(`a member value (${word[0]}.${member[1]})`);
  if (locals.has(word[0]!)) return { value: new Made(word[0]!), end };
  refuse(`an unknown identifier (${word[0]})`);
};

const readArray = (text: string, start: number, icons: ReadonlyMap<string, string>, locals: ReadonlySet<string>): { value: unknown[]; end: number } => {
  let pos = skipBlank(text, start + 1);
  const value: unknown[] = [];
  if (text[pos] === ']') return { value, end: pos + 1 };
  for (;;) {
    const read = readValue(text, pos, icons, locals);
    value.push(read.value);
    pos = skipBlank(text, read.end);
    if (text[pos] === '.') refuse('a computed value');
    if (text[pos] === ',') { pos = skipBlank(text, pos + 1); if (text[pos] === ']') return { value, end: pos + 1 }; continue; }
    if (text[pos] === ']') return { value, end: pos + 1 };
    refuse('a syntax error');
  }
};

const readObject = (text: string, start: number, icons: ReadonlyMap<string, string>, locals: ReadonlySet<string>): { value: Record<string, unknown>; end: number } => {
  let pos = skipBlank(text, start + 1);
  const value: Record<string, unknown> = {};
  if (text[pos] === '}') return { value, end: pos + 1 };
  for (;;) {
    pos = skipBlank(text, pos);
    let name: string;
    if (text[pos] === '\'' || text[pos] === '"') {
      const key = readString(text, pos);
      name = key.value;
      pos = key.end;
    } else {
      const key = /^[\w$]+/.exec(text.slice(pos));
      if (!key) refuse('a syntax error');
      name = key[0]!;
      pos += name.length;
    }
    if (text[pos] === '(') refuse('a function value');
    pos = skipBlank(text, pos);
    if (text[pos] !== ':') refuse('a syntax error');
    const read = readValue(text, pos + 1, icons, locals);
    value[name] = read.value;
    pos = skipBlank(text, read.end);
    if (text[pos] === '.') refuse('a computed value');
    if (text[pos] === ',') { pos = skipBlank(text, pos + 1); if (text[pos] === '}') return { value, end: pos + 1 }; continue; }
    if (text[pos] === '}') return { value, end: pos + 1 };
    refuse('a syntax error');
  }
};

/** A `createX(…)` call by its factory and the position of its argument, in order, outside strings and comments. */
function scanCalls(text: string): { factory: string; argument: number }[] {
  const calls: { factory: string; argument: number }[] = [];
  let pos = 0;
  while (pos < text.length) {
    const c = text[pos]!;
    if (c === '\'' || c === '"') {
      const read = readString(text, pos);
      pos = read.end;
      continue;
    }
    if (c === '`') {
      // Skipped whole, ${} and all: a template in a place the reader does not read is not its business.
      pos++;
      while (pos < text.length && text[pos] !== '`') pos += text[pos] === '\\' ? 2 : 1;
      pos++;
      continue;
    }
    if (c === '/' && text[pos + 1] === '/') { const end = text.indexOf('\n', pos); pos = end < 0 ? text.length : end; continue; }
    if (c === '/' && text[pos + 1] === '*') { const end = text.indexOf('*/', pos); pos = end < 0 ? text.length : end + 2; continue; }
    if (/[A-Za-z_$]/.test(c)) {
      const word = /^[A-Za-z_$][\w$]*/.exec(text.slice(pos))![0]!;
      const call = /^\s*\(/.exec(text.slice(pos + word.length));
      // A method of the page's (document.createElement) is no factory.
      if (call && /^create[A-Z]/.test(word) && text[pos - 1] !== '.') calls.push({ factory: word, argument: pos + word.length + call[0].length });
      pos += word.length;
      continue;
    }
    pos++;
  }
  return calls;
}

/**
 * The icons the code names: those its imports bring (`import editIcon from './icons/edit.svg?raw'`), and the
 * SVG constants it declares (`const smallIcon = "<svg…>"`). An import that is not one of ours stays unknown,
 * and refuses when used.
 */
function readIcons(code: string): Map<string, string> {
  const icons = new Map<string, string>();
  for (const [, name, file] of code.matchAll(/^[ \t]*import\s+([\w$]+)\s+from\s+'\.\/icons\/([\w.-]+)\.svg\?raw';/gm)) {
    const svg = symbolByFile(file!);
    if (svg !== undefined) icons.set(name!, svg);
  }
  for (const [, name, literal] of code.matchAll(/^[ \t]*const\s+([\w$]+)\s*=\s*("(?:[^"\\]|\\.)*");?[ \t]*$/gm)) {
    try {
      const svg = JSON.parse(literal!) as string;
      if (svg.trimStart().startsWith('<svg')) icons.set(name!, svg);
    } catch { /* Not data: the name stays unknown, and refuses when used. */ }
  }
  return icons;
}

/** The generated html's element markup, with what its module script sets (icons, indeterminate) as attributes. */
function elementMarkup(generated: string, host: string): string {
  const [element, script = ''] = generated.split('<script type="module">');
  let markup = element!.trim();
  // The script's own icon names (its imports, its constants), not the JavaScript code's: what its
  // `setAttribute` wiring can name.
  const icons = readIcons(script);
  // The script's `setAttribute` wiring, folded into the markup: `variable.setAttribute('icon', editIcon)`
  // becomes an attribute of the element the selector addresses, as the Overview figures are built. What the
  // selector cannot place, or a value that is not an icon, stays with the script.
  const place = (selector: string | undefined, attribute: string) => {
    let find: RegExp;
    let nth = 1;
    if (!selector) find = new RegExp(`<m-${host}(?=[\\s>])`, 'g');
    else if (selector.startsWith('#')) {
      const tag = new RegExp(`<([a-z-]+)(?=[^>]* id="${selector.slice(1)}")`).exec(markup)?.[1];
      if (!tag) return;
      find = new RegExp(`<${tag}(?=[\\s>])(?=[^>]* id="${selector.slice(1)}")`, 'g');
    } else {
      const match = /^([a-z-]+)((?:\[[\w-]+="[^"]*"\])*)(?::nth-of-type\((\d+)\))?$/.exec(selector);
      if (!match) return;
      find = new RegExp(`<${match[1]}(?=[\\s>])${[...match[2]!.matchAll(/\[([^\]]+)\]/g)].map(([, part]) => `(?=[^>]* ${part!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`).join('')}`, 'g');
      nth = Number(match[3] ?? 1);
    }
    markup = markup.replace(find, open => (--nth === 0 ? `${open} ${attribute}` : open));
  };
  for (const line of script.split('\n')) {
    const set = /^\s*\w+(?:\.querySelector\('([^']+)'\))?\.setAttribute\('([\w-]+)', (\w+)\);/.exec(line);
    const icon = set ? icons.get(set[3]!) : undefined;
    if (set && icon !== undefined) place(set[1], `${set[2]}="${escapeAttribute(icon)}"`);
    if (/^\s*\w+\.indeterminate = true;/.test(line)) place(undefined, 'data-indeterminate');
  }
  return markup;
}

/**
 * The JavaScript code as the element markup of its factory calls, in call order — what the html pre is
 * generated from, so an edit applies through the same diff as the Web Components code's. A group's fields are inside it. `metas` are the
 * factories' element specs, as the code payload carries them.
 */
export function factoryMarkup(code: string, metas: Readonly<Record<string, ElementMeta>>): FactoryCode {
  try {
    const icons = readIcons(code);
    const locals = new Set([...code.matchAll(/^const\s+([\w$]+)\s*=\s*create[A-Z]\w*\s*\(/gm)].map(match => match[1]!));
    const calls = scanCalls(code);
    // A whole scene's code (scene-code.ts) has its markup in a template, where its factories have their places.
    const scene = /^const [\w$]+ = html\(`((?:[^`\\]|\\.)*)`\);/m.exec(code)?.[1]?.replace(/\\([`$\\])/g, '$1');
    if (!calls.length && scene === undefined) return { reason: 'no createX({ … }) call to apply' };
    // The markup of each call, and by the name the code gives it: a group takes its fields' into its own.
    const made: { name?: string; markup: string }[] = [];
    for (const { factory, argument } of calls) {
      const meta = metas[factory];
      if (!meta) refuse(`an unsupported factory (${factory})`);
      if (code[skipBlank(code, argument)] !== '{') refuse(`a call of ${factory}(…) without an object literal`);
      const read = readValue(code, argument, icons, locals);
      if (!isObject(read.value)) refuse(`a call of ${factory}(…) without an object literal`);
      if (code[skipBlank(code, read.end)] !== ')') refuse('a syntax error');
      const config = { ...read.value }, inside: string[] = [];
      for (const [key, value] of Object.entries(config)) {
        if (!Array.isArray(value) || !value.length || !value.every(item => item instanceof Made)) continue;
        for (const { name } of value) {
          const at = made.findIndex(one => one.name === name);
          if (at < 0) refuse(`an unknown identifier (${name})`);
          inside.push(made.splice(at, 1)[0]!.markup);
        }
        delete config[key];
      }
      const stray = madeIn(config);
      if (stray) refuse(`an unknown identifier (${stray})`);
      let markup: string;
      try {
        markup = elementMarkup(frameworkCode('html', meta, config, { example: { handlers: [], actions: [] } }), meta.name);
      } catch {
        refuse(`a value ${factory} cannot show as markup`);
      }
      if (inside.length) markup = markup.replace(/(?=<\/[\w-]+>$)/, () => inside.join('\n'));
      made.push({ name: /const\s+([\w$]+)\s*=\s*\w+\s*\($/.exec(code.slice(0, argument))?.[1], markup });
    }
    const markup = scene === undefined ? made.map(one => one.markup).join('\n')
      : scene.replace(/<slot name="([^"]*)"([^>]*)><\/slot>/g, (whole, name: string) => made.find(one => one.name === name)?.markup ?? whole);
    return { calls: calls.length, markup };
  } catch (error) {
    return { reason: error instanceof Refused ? error.message : 'a syntax error' };
  }
}
