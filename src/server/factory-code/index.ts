// A scene's Vanilla code with every component from its factory (the owner, 2026-12-29: "the whole scene uses factories"):
// its markup becomes calls (recipes.ts) and elements (values.ts), its rules classes (rules.ts), and what it does is a script
// written for factories (data/scenes/factories). Null while one of its components or its script has none yet: the scene's
// code is then its elements', as before (scene-code.ts).
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createIconNamer } from '../../shared/icon-code';
import { unescape, type Element, type Node } from '../authored-html';
import { drawingsIn } from '../drawings';
import { attr, listItem, NoFactoryYet, RECIPES, type Maker } from './recipes';
import { factoryRules } from './rules';
import { call, code, gathered, isCall, isMarkup, write, type Markup, type Value } from './values';

const DIR = resolve(import.meta.dir, '../../../data/scenes/factories');
const isElement = (node: Node): node is Element => typeof node !== 'string';
const all = (nodes: readonly Node[]): Element[] => nodes.filter(isElement).flatMap(element => [element, ...all(element.children)]);

// ---- What it does ----

/** A script: the parts it takes, by the name it gives each, and the function that starts it. */
interface Script { parts: Record<string, string>; name: string; code: string }
let scripts: Map<string, Script[]> | undefined;
/** The scripts for factories, by the elements' script they stand for: `add-items.list.js` is one of `add-items`. */
const factoryScripts = () => scripts ??= readdirSync(DIR).filter(file => file.endsWith('.js')).sort().reduce((map, file) => {
  const source = readFileSync(resolve(DIR, file), 'utf8').trim();
  const [declared = '', body] = /export const parts = (\{[\s\S]*?\n?\});\n+/.exec(source) ?? [];
  const script: Script = {
    parts: Object.fromEntries([...(body ?? '').matchAll(/(\w+): '([^']+)'/g)].map(([, name, selector]) => [name!, selector!])),
    name: /^export function (\w+)\(/m.exec(source)![1]!, code: source.replace(declared, '').replace(/^export /gm, ''),
  };
  const key = file.split('.')[0]!;
  return map.set(key, [...map.get(key) ?? [], script]);
}, new Map<string, Script[]>());

/** Whether an element is the one a part names: a tag, a class and attributes. */
const matches = (element: Element, selector: string) => {
  const [, tag, classes = '', attributes = ''] = /^([\w-]*)((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/.exec(selector) ?? [];
  return (!tag || element.tag === tag) && classes.split('.').filter(Boolean).every(name => (attr(element, 'class') ?? '').split(' ').includes(name))
    && [...attributes.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, name, value]) => { const has = attr(element, name!); return has !== undefined && (value === undefined || has === value); });
};

// ---- The scene ----

const HELPER = `// Markup with elements in it: each leaves its place, and takes it once the markup is parsed.
const html = (strings, ...values) => {
  const template = document.createElement('template');
  const place = (value, at) => (typeof value === 'string' ? value : \`<slot name="\${at}"></slot>\`);
  template.innerHTML = strings.map((string, at) => (at ? place(values[at - 1], at - 1) + string : string)).join('').trim();
  const content = document.importNode(template.content, true);
  for (const slot of content.querySelectorAll('slot')) slot.replaceWith(...[values[slot.name]].flat());
  return content.firstElementChild;
};`;
/** Declarations of a line each stand together; a longer one has a line around it. */
const together = (made: readonly string[]) => made.reduce((text, one, at) => `${text}${!at ? '' : one.includes('\n') || made[at - 1]!.includes('\n') ? '\n\n' : '\n'}${one}`, '');
const camel = (name: string) => name.replace(/[-_]+(\w)/g, (_, letter: string) => letter.toUpperCase());

export interface FactoryScene { nodes: readonly Node[]; css: string; scripts: readonly string[]; iconOf: (name: string) => string | undefined }

/** The scene's code; null when a component or a script of it has no factory version yet. */
export function factoryCode(scene: FactoryScene): string | null {
  try { return written(scene); } catch (error) { if (error instanceof NoFactoryYet) return null; throw error; }
}

function written(scene: FactoryScene): string | null {
  const elements = all(scene.nodes);
  if (elements.some(element => element.tag.startsWith('m-') && !RECIPES[element.tag] && !/-item$/.test(element.tag))) return null;
  // Each script with its parts, all found; one of several versions is the first whose parts the scene has.
  const bound = scene.scripts.map(file => {
    for (const script of factoryScripts().get(file) ?? []) {
      const found = Object.entries(script.parts).map(([name, selector]) => [name, selector.split('@'), elements.find(element => matches(element, selector.split('@')[0]!))] as const);
      if (found.every(([, , element]) => element)) return { script, found };
    }
    return null;
  });
  if (bound.includes(null)) return null;
  const used = new Set(['html', 'app']), names = new Map<Element, string>(), options = new Map<Element, [option: string, name: string][]>();
  for (const { found } of bound.filter(one => one !== null)) for (const [name, [, option], element] of found) {
    used.add(name);
    if (option) options.set(element!, [...options.get(element!) ?? [], [option, name]]); else names.set(element!, name);
  }

  const icons = createIconNamer(), modules = new Map<string, Set<string>>(), made: string[] = [], opening: string[] = [];
  const unique = (base: string) => { let name = base; for (let n = 2; used.has(name); n++) name = `${base}${n}`; used.add(name); return name; };
  const take = (name: string, from = 'material') => modules.set(from, (modules.get(from) ?? new Set()).add(name));
  const declare = (name: string, value: Value) => { made.push(`const ${name} = ${write(value)};`); return code(name); };
  const slots = new Set([...scene.css.matchAll(/\[slot="([\w-]+)"\]/g)].map(match => match[1]!));
  // A hook stays when a rule of the scene's own reads it, not one of the page around it.
  const classes = new Set(elements.flatMap(element => (attr(element, 'class') ?? '').split(' ')));
  const hooks = (name: string) => scene.css.split('\n').some(line => new RegExp(`\\[${name}(?![\\w-])`).test(line) && [...line.matchAll(/\.([a-z][\w-]*)/g)].every(([, one]) => classes.has(one!)));

  const component = (element: Element): Value => {
    const recipe = RECIPES[element.tag]!, { options: config, then = [], shown = [] } = recipe.make(element, maker);
    take(recipe.factory, recipe.from);
    // What a script asks of its options is a list of its own, by the name it gives it.
    for (const [option, name] of options.get(element) ?? []) { declare(name, config[option]!); config[option] = code(name); }
    const style = attr(element, 'style'), kept = names.get(element);
    if (!kept && !then.length && !shown.length && !style) return call(recipe.factory, config);
    const name = kept ?? unique(camel(element.tag.slice(2)));
    const lines = [...then.map(([method, value]) => `${name}.${method}(${Array.isArray(value) && !value.length ? '' : write(value)});`), ...(style ? [`${name}.element.style.cssText = ${write(style)};`] : [])];
    made.push([`const ${name} = ${write(call(recipe.factory, config, false))};`, ...lines].join('\n'));
    opening.push(...shown.map(method => `${name}.${method}();`));
    return code(`${name}.element`);
  };
  const markup = (element: Element): Value => {
    const slot = attr(element, 'slot'), attrs = element.attrs.filter(([name]) => name !== 'slot' && (!name.startsWith('data-') || hooks(name))).map(([name, value]): [string, Value | null] => [name, value === null ? null : unescape(value)]);
    if (slot && slots.has(slot)) { const own = attrs.find(([name]) => name === 'class'); if (own) own[1] = `${own[1] as string} ${slot}`; else attrs.unshift(['class', slot]); }
    const drawings = drawingsIn(element, icons);
    const value: Markup = { kind: 'markup', tag: element.tag, attrs, children: drawings ? [code(drawings)] : maker.placed(element.children) };
    const name = names.get(element);
    return name ? declare(name, value) : value;
  };
  /** Nodes as values, one each. */
  const values = (nodes: readonly Node[]): Value[] => nodes.flatMap((node): Value[] => {
    if (typeof node === 'string') return node.trim() ? [unescape(node).replace(/\s+/g, ' ')] : [];
    if (node.tag !== 'template') return [RECIPES[node.tag] ? component(node) : markup(node)];
    // A template holds what a script adds: rows as a list takes them, or elements.
    const name = names.get(node);
    if (name) declare(name, gathered(all(node.children).some(child => child.tag === 'm-list-item') ? node.children.filter(isElement).map(item => listItem(item, maker)) : values(node.children)));
    return [];
  });
  const maker: Maker = {
    value: text => text.trimStart().startsWith('<svg') ? code(icons.name(text, 'icon')) : text,
    placed: nodes => gathered(values(nodes)).map(value => {
      // Several alike are a list of their own, by what they are.
      if (typeof value !== 'object' || Array.isArray(value) || value.kind !== 'repeated') return value;
      const each = (value as { each: Value }).each, of = isCall(each) ? each.factory.replace(/^create/, '') : isMarkup(each) ? each.tag === 'img' ? 'photo' : each.tag : 'item';
      return declare(unique(`${of[0]!.toLowerCase()}${of.slice(1)}${/(x|s|ch)$/.test(of) ? 'es' : 's'}`), value);
    }),
    one(nodes, name) {
      const [only, ...rest] = maker.placed(nodes);
      const value: Value = rest.length ? { kind: 'markup', tag: 'div', attrs: [], children: [only!, ...rest] } : only!;
      // A pane or a sheet's content of several lines reads best by its own name.
      return isMarkup(value) && write(value).includes('\n') ? declare(unique(name), value) : value;
    },
  };

  const root = scene.nodes.find(isElement)!;
  if (!isElement(root) || root.tag.startsWith('m-')) return null;
  declare('app', markup(root));
  const does = bound.filter(one => one !== null).map(({ script, found }) => ({ script, call: `${script.name}({ ${found.map(([name]) => name).join(', ')} });` }));
  for (const { script } of does) {
    for (const [, name] of script.code.matchAll(/(?<![.\w])(create[A-Z]\w*)\(/g)) if (!new RegExp(`function ${name}\\b`).test(script.code)) take(name!);
    for (const [, name] of script.code.matchAll(/\b(\w+Icon)\b/g)) { const svg = scene.iconOf(name!); if (svg) icons.name(svg, 'icon'); }
  }

  const text = `${made.join('\n')}\n${does.map(({ script }) => script.code).join('\n')}`;
  const named = new Set([...text.matchAll(/\bclass(?:Name)?(?: = |=)(["'])(.*?)\1/g)].flatMap(match => match[2]!.split(' ')));
  const css = factoryRules(scene.css, selector => {
    const plain = selector.replace(/:not\([^)]*\)/g, '');
    return [...plain.matchAll(/\.([\w-]+)/g)].every(([, name]) => name!.startsWith('mtrl-') || named.has(name!)) && [...plain.matchAll(/\[(data-[\w-]+)/g)].every(([, name]) => text.includes(` ${name}`));
  });
  const main = [...modules.get('material') ?? []].sort(), others = [...modules].filter(([from]) => from !== 'material');
  const imports = [
    ...(main.length ? [`import { ${main.join(', ')} } from 'material';`] : []),
    ...others.map(([from, set]) => `import { ${[...set].join(', ')} } from '${from}';`),
    "import 'material/styles';", ...others.map(([from]) => `import 'material/styles/${from.split('/').at(-1)}';`),
  ].map(line => line.length <= 120 ? line : line.replace('{ ', '{\n  ').replace(' }', ',\n}').replace(/, (?=create)/g, ',\n  '));
  return [
    imports.join('\n'), icons.imports().trimEnd() + (icons.declarations() ? `\n${icons.declarations().trimEnd()}` : ''), HELPER,
    `// The scene: its components, and the page they stand in.\n${together(made)}`,
    `// Its styles.\ndocument.head.append(html\`\n  <style>\n${css.replace(/^(?=.)/gm, '    ').replace(/\\/g, '\\\\').replace(/`/g, '\\`')}\n  </style>\n\`);`,
    ['document.body.append(app);', ...opening].join('\n'), ...does.flatMap(({ script, call: start }) => [script.code, start]),
  ].filter(Boolean).join('\n\n') + '\n';
}
