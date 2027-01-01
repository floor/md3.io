// A scene's Vanilla code with every component from its factory (the owner, 2026-12-29: "the whole scene uses factories"):
// its markup becomes calls (recipes) and elements (values.ts), its rules classes (rules.ts), and what it does is a script
// written for factories (scripts.ts, data/scenes/factories). Null while one of its components or its script has none yet: the
// scene's code is then its elements', as before (scene-code.ts).
import { createIconNamer } from '../../shared/icon-code';
import { unescape, type Element, type Node } from '../authored-html';
import { drawingsIn } from '../drawings';
import { eachOf, isEach } from '../from-data';
import { attr, camel, DECLARED, isElement, listItem, NoFactoryYet, passedOn, RECIPES, type Maker } from './recipes';
import { factoryRules } from './rules';
import { factoryScripts, matches, type Part } from './scripts';
import { call, code, gathered, isCall, isCode, isList, isMarkup, isRepeated, write, type Markup, type Options, type Value } from './values';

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
/** An element's own word, the last of its class: `mail-comment` is a comment. */
const wordOf = ({ attrs }: Markup) => { const own = attrs.find(([name]) => name === 'class')?.[1]; return typeof own === 'string' ? /([a-z]+)(--[\w-]+)?( |$)/.exec(own)?.[1] : undefined; };
const plural = (name: string) => `${name}${/(x|s|ch)$/.test(name) ? 'es' : 's'}`;

/** Every element of a tree, with those it stands in. */
const withAround = (nodes: readonly Node[], around: readonly Element[] = []): [Element, readonly Element[]][] =>
  nodes.filter(isElement).flatMap(element => [[element, around] as [Element, readonly Element[]], ...withAround(element.children, [...around, element])]);

export interface FactoryScene {
  nodes: readonly Node[];
  css: string;
  scripts: readonly string[];
  /** A script's data, by the word that stands for it (`$PLACES`). */
  data?: Readonly<Record<string, string>>;
  iconOf: (name: string) => string | undefined;
  /** The imports of the scene's data (from-data.ts). */
  imports?: readonly string[];
}

/** The scene's code; null when a component or a script of it has no factory version yet. */
export function factoryCode(scene: FactoryScene): string | null {
  try { return written(scene); } catch (error) {
    if (!(error instanceof NoFactoryYet)) throw error;
    if (process.env.FACTORY_CODE_WHY) console.log(`  why: ${error.message}`);
    return null;
  }
}

/** Each script with its parts, all found; of several versions, the first whose parts the scene has. */
function bind(files: readonly string[], elements: readonly [Element, readonly Element[]][]) {
  return files.map(file => {
    const missed: string[] = [];
    for (const script of factoryScripts().get(file) ?? []) {
      const parts = script.parts.map((part): Part & { elements: Element[] } => ({ ...part, elements: elements.filter(([element, around]) => matches(element, around, part.selector)).map(([element]) => element) }));
      const missing = parts.filter(part => !part.elements.length && !part.optional && !part.every && part.name !== 'app');
      if (!missing.length) return { script, parts };
      missed.push(missing.map(part => part.selector).join(', '));
    }
    throw new NoFactoryYet(`script ${file}${missed.length ? `: no ${missed.join(' / ')}` : ''}`);
  });
}

/** These pass their own `aria-` attributes on, or take them as options. */
const NAMED = new Set(['m-scaffold', 'm-slider', 'm-toolbar', 'm-dialog', 'm-menu', 'm-bottom-sheet', 'm-side-sheet']);

function written(scene: FactoryScene): string {
  const placed = withAround(scene.nodes), elements = placed.map(([element]) => element);
  const unknown = elements.find(element => element.tag.startsWith('m-') && !RECIPES[element.tag] && !DECLARED.test(element.tag));
  if (unknown) throw new NoFactoryYet(`component ${unknown.tag}`);
  const filled = (text: string) => text.replace(/\$[A-Z]+\b/g, word => scene.data?.[word] ?? word);
  const bound = bind(scene.scripts, placed).map(({ script, parts }) => ({ script: { ...script, code: filled(script.code) }, parts })), behaviour = bound.map(({ script }) => script.code).join('\n');

  // The names the scripts give: to one element, to all of a kind, to an option.
  const asElement = new Set<Element>();
  const used = new Set(['html', 'app']), names = new Map<Element, string>(), groups = new Map<Element, { name: string; members: Element[]; elements: boolean }>(), options = new Map<Element, [option: string, name: string][]>();
  // Where two scripts take the same one, it has the first's name; `given` is what each script is handed, by its own.
  const given = new Map<Part, string>(), late: { name: string; members: Element[] }[] = [], asElements = new Map<Part, Element>();
  const unique = (base: string) => { let name = base; for (let n = 2; used.has(name); n++) name = `${base}${n}`; used.add(name); return name; };
  for (const { parts } of bound) for (const part of parts) {
    const { option, every, elements: found } = part, [only] = found, elementOnly = option === 'element';
    if (part.name === 'app' || !only) continue;
    const shares = (!option || elementOnly) && (every ? found.every(element => groups.get(element)?.members.length === found.length) : names.has(only) || groups.has(only));
    // Another script may call something else by the same name.
    const name = shares ? part.name : unique(part.name);
    if (name !== part.name) given.set(part, name);
    if (option && !elementOnly) options.set(only, [...options.get(only) ?? [], [option, name]]);
    else if (every) {
      const same = found.every(element => groups.get(element)?.members.length === found.length) && groups.get(only)!;
      if (elementOnly && RECIPES[only.tag]) asElements.set(part, only);
      if (same) {
        // One script takes the elements, another the components: the list is the components', by their name.
        if (same.elements && !elementOnly && RECIPES[only.tag]) { const name = unique(part.name); for (const element of found) groups.set(element, { name, members: found, elements: false }); }
        given.set(part, groups.get(only)!.name);
      }
      else if (found.some(element => names.has(element) || groups.has(element))) late.push({ name, members: found });
      else for (const element of found) groups.set(element, { name, members: found, elements: elementOnly });
    } else if (names.has(only)) given.set(part, names.get(only)!);
    else if (groups.has(only)) given.set(part, `${groups.get(only)!.name}[${groups.get(only)!.members.indexOf(only)}]`);
    else { names.set(only, name); if (elementOnly) asElement.add(only); }
  }

  for (const [part, first] of asElements) { const group = groups.get(first); if (group && !group.elements) given.set(part, `${group.name}.map(({ element }) => element)`); }

  // The classes an imported drawing has: a map's roads and names.
  const drawn = new Set<string>();
  const icons = createIconNamer(), modules = new Map<string, Set<string>>(), made: string[] = [], opening: string[] = [], known = new Map<Element, Value>(), floating = new Set<Element>();
  for (const { members } of late) for (const member of members) if (!names.has(member) && !groups.has(member)) names.set(member, unique(camel(member.tag.replace(/^m-/, ''))));
  const take = (name: string, from = 'material') => modules.set(from, (modules.get(from) ?? new Set()).add(name));
  const declare = (name: string, value: Value) => { made.push(`const ${name} = ${write(value)};`); return code(name); };
  const slots = new Set([...scene.css.matchAll(/\[slot="([\w-]+)"\]/g)].map(match => match[1]!));
  // What another component points at by its id is made first, by a name of its own.
  const ids = new Map(elements.flatMap(element => attr(element, 'id') ? [[attr(element, 'id')!, element] as const] : []));
  // A menu whose script names its opener at each press starts at the first that opens it.
  const opener = elements.find(element => attr(element, 'data-opens') !== undefined);
  if (opener) for (const element of elements) { if (element.tag === 'm-menu' && attr(element, 'anchor') === undefined) element.attrs = [...element.attrs, ['anchor', 'menu-trigger']]; const id = attr(element, 'anchor'); if (id && !ids.has(id)) ids.set(id, opener); }
  const pointed = new Set(elements.flatMap(element => [attr(element, 'for'), attr(element, 'anchor')]).filter(id => id !== undefined));
  const isPointed = (element: Element) => [...pointed].some(id => ids.get(id) === element);
  // A hook stays when the script, or a rule of the scene's own, reads it.
  const classes = new Set(elements.flatMap(element => (attr(element, 'class') ?? '').split(' ')));
  const hooks = (name: string) => new RegExp(`dataset\\.${camel(name.slice(5))}\\b|\\[${name}(?![\\w-])`).test(behaviour)
    || scene.css.split('\n').some(line => new RegExp(`\\[${name}(?![\\w-])`).test(line) && [...line.matchAll(/\.([a-z][\w-]*)/g)].every(([, one]) => classes.has(one!)));

  /** What a component is beside its factory's options: lines on it once it is made. */
  const beside = (element: Element, classless = false): string[] => element.attrs.flatMap(([key, raw]) => {
    const value = raw === null ? '' : unescape(raw);
    if (key === 'hidden') return ['$.element.hidden = true;'];
    // One by one: a component keeps properties of its own there.
    if (key === 'style') return value.split(';').filter(one => one.trim()).map(one => {
      const [property, ...set] = one.split(':'), name = property!.trim(), to = write(set.join(':').trim());
      return name.startsWith('--') ? `$.element.style.setProperty(${write(name)}, ${to});` : `$.element.style.${camel(name)} = ${to};`;
    });
    if (key === 'class' && classless) return [`$.element.classList.add(${value.split(' ').map(one => write(one)).join(', ')});`];
    if (key.startsWith('data-') && hooks(key)) return [`$.element.dataset.${camel(key.slice(5))} = ${write(value)};`];
    return passedOn(element, key) && !NAMED.has(element.tag) ? [`$.element.setAttribute(${write(key)}, ${write(value)});`] : [];
  });
  const component = (element: Element): Value => {
    const recipe = RECIPES[element.tag]!, { options: config, then = [], shown = [] } = recipe.make(element, maker);
    take(recipe.factory, recipe.from);
    // What a script asks of its options is a list of its own, by the name it gives it.
    for (const [option, name] of options.get(element) ?? []) { declare(name, config[option] ?? []); config[option] = code(name); }
    if (attr(element, 'class') && !recipe.classless) config.class = attr(element, 'class')!;
    if (recipe.floats) floating.add(element);
    const kept = names.get(element), lines = beside(element, recipe.classless);
    if (!kept && !then.length && !shown.length && !lines.length && !isPointed(element) && !recipe.floats) return call(recipe.factory, config);
    const name = kept ?? unique(camel(element.tag.slice(2)));
    // A script that takes its element alone has it by that name.
    if (asElement.has(element) && !then.length && !shown.length && !lines.length) return declare(name, call(recipe.factory, config));
    const after = [...then.map(([line, value]) => line.replace('#', () => value === undefined ? '' : write(value))), ...lines].map(line => line.replace('$', () => name));
    made.push([`const ${name} = ${write(call(recipe.factory, config, false))};`, ...after].join('\n'));
    opening.push(...shown.map(method => `${name}.${method}();`));
    return code(`${name}.element`);
  };
  const markup = (element: Element): Value => {
    const slot = attr(element, 'slot');
    // What a script reads of its data (`data-tracks`) is a list of its own.
    for (const [option, name] of options.get(element) ?? []) declare(name, JSON.parse(attr(element, `data-${option}`)!) as Value);
    const data = new Set((options.get(element) ?? []).map(([option]) => `data-${option}`));
    const attrs = element.attrs.filter(([name]) => name !== 'slot' && (name !== 'id' || !isPointed(element) || scene.css.includes(`#${attr(element, 'id')}`)) && (!name.startsWith('data-') || (hooks(name) && !data.has(name))))
      .map(([name, value]): [string, Value | null] => [name, value === null ? null : unescape(value)]);
    if (slot && slots.has(slot)) { const own = attrs.find(([name]) => name === 'class'); if (own) own[1] = `${own[1] as string} ${slot}`; else attrs.unshift(['class', slot]); }
    const drawings = drawingsIn(element, icons);
    if (drawings) for (const [inside] of withAround(element.children)) (attr(inside, 'class') ?? '').split(' ').forEach(one => drawn.add(one));
    const value: Markup = { kind: 'markup', tag: element.tag, attrs, children: drawings ? [code(drawings)] : maker.placed(element.children) };
    const name = names.get(element) ?? (isPointed(element) ? unique(element.tag === 'button' ? 'button' : 'opener') : undefined);
    return name ? declare(name, value) : value;
  };
  /** One element, made once; a member of a group by its place in it, all of the group made at the first. */
  const make = (element: Element): Value => {
    if (known.has(element)) return known.get(element)!;
    const build = (one: Element) => RECIPES[one.tag] ? component(one) : markup(one), group = groups.get(element);
    if (!group || names.has(element)) { const value = build(element); known.set(element, value); return value; }
    // The script takes components as they are, elements as elements.
    const parts = group.members.map(member => {
      const part = build(member);
      if (group.elements) return part;
      return isCall(part) ? { ...part, element: false } : RECIPES[member.tag] && isCode(part) ? code(part.code.replace(/\.element$/, '')) : part;
    });
    declare(group.name, gathered(parts));
    group.members.forEach((member, at) => known.set(member, code(`${group.name}[${at}]${RECIPES[member.tag] && !group.elements ? '.element' : ''}`)));
    return known.get(element)!;
  };
  /** Nodes as values, one each; what attaches itself to the page stands nowhere. */
  const values = (nodes: readonly Node[]): Value[] => nodes.flatMap((node): Value[] => {
    if (typeof node === 'string') return node.trim() ? [unescape(node).replace(/\s+/g, ' ')] : [];
    // One for each entry of the data: a script that takes them all has them by its own name.
    if (isEach(node)) {
      const { of, as, row } = eachOf(node), one = RECIPES[row.tag] ? component(row) : markup(row), group = groups.get(row);
      if (!isCall(one) && !isMarkup(one)) throw new NoFactoryYet(`a row of ${of} made on more than one line`);
      const made = (each: Value) => `${of}.map((${as}) => ${write(each)})`;
      if (!group) return [code(made(one), true)];
      const components = isCall(one) && !group.elements;
      declare(group.name, code(made(components ? { ...one, element: false } : one)));
      return [code(components ? `${group.name}.map(({ element }) => element)` : group.name, true)];
    }
    if (node.tag !== 'template') { const value = make(node); return floating.has(node) ? [] : [value]; }
    // A template holds what a script adds: rows as a list takes them, or elements.
    const name = names.get(node), group = groups.get(node);
    const held = (template: Element) => {
      const inside = template.children.filter(isElement);
      return gathered(inside.some(child => child.tag === 'm-list-item') ? inside.map(item => listItem(item, maker)) : values(template.children));
    };
    if (name) declare(name, held(node));
    else if (group && !known.has(node)) {
      declare(group.name, group.members.map(held));
      for (const member of group.members) known.set(member, code(group.name));
    }
    return [];
  });
  const maker: Maker = {
    take,
    isNamed: element => names.has(element) || groups.has(element),
    value: text => text.trimStart().startsWith('<svg') ? code(icons.name(text, 'icon')) : text,
    placed(nodes) {
      const all = values(nodes), own = nodes.filter(isElement), group = own[0] && groups.get(own[0]);
      // A whole group, side by side: the script's own array.
      if (group && all.length === group.members.length && own.length === all.length && own.every((node, at) => group.members[at] === node))
        return [code(RECIPES[own[0]!.tag] && !group.elements ? `${group.name}.map(({ element }) => element)` : group.name, true)];
      return gathered(all).map(value => {
        // Several alike are a list of their own, by what they are.
        if (!isRepeated(value)) return value;
        const { each } = value, of = isCall(each) ? each.factory.replace(/^create/, '') : isMarkup(each) ? each.tag === 'img' ? 'photo' : wordOf(each) ?? each.tag : 'item';
        return code(declare(unique(plural(`${of[0]!.toLowerCase()}${of.slice(1)}`)), value).code, true);
      });
    },
    one(nodes, name, attrs = []) {
      const parts = maker.placed(nodes), [only] = parts;
      const value: Value = parts.length !== 1 || only === undefined || typeof only === 'string' || isList(only) ? { kind: 'markup', tag: 'div', attrs, children: parts } : only;
      // A pane or a sheet's content of several lines reads best by its own name.
      return isMarkup(value) && write(value).includes('\n') ? declare(unique(name), value) : value;
    },
    byId(id) {
      const element = ids.get(id), value = element && known.get(element);
      if (!element) return undefined;
      if (!value || !isCode(value)) throw new NoFactoryYet(`#${id} is made after what points at it`);
      return value;
    },
    facts: element => Object.fromEntries(element.attrs.filter(([name]) => name.startsWith('data-') && new RegExp(`\\b${camel(name.slice(5))}\\b`).test(behaviour)).map(([name, value]): [string, Value] => {
      const text = value === null ? '' : unescape(value);
      return [camel(name.slice(5)), value === null ? true : /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : text];
    })) as Options,
  };

  // A scene is an app's element, or a component alone: a scaffold, which has the whole window.
  const root = scene.nodes.find(isElement);
  if (!root) throw new NoFactoryYet('a scene without an element');
  const alone = root.tag.startsWith('m-') ? unique(camel(root.tag.slice(2))) : undefined;
  if (alone) { names.set(root, alone); make(root); } else declare('app', markup(root));
  // What stands beside the scene's root: a dialog, a snackbar, what a script adds.
  values(scene.nodes.filter(node => node !== root));
  for (const { name, members } of late) made.push(`const ${name} = [${members.map(member => names.get(member) ?? `${groups.get(member)!.name}[${groups.get(member)!.members.indexOf(member)}]`).join(', ')}];`);
  for (const { parts } of bound) for (const part of parts) if (part.every && !part.elements.length) given.set(part, '[]');
  const does = bound.map(({ script, parts }) => {
    const handed = parts.filter(part => part.elements.length || part.every || part.name === 'app').map(part => { const as = given.get(part); return as && as !== part.name ? `${part.name}: ${as}` : part.name; });
    return { script, call: `${script.name}(${handed.length ? `{ ${handed.join(', ')} }` : ''});` };
  });
  for (const [, name] of behaviour.matchAll(/(?<![.\w])(create[A-Z]\w*)\(/g)) if (!new RegExp(`function ${name}\\b|const ${name} =`).test(behaviour)) take(name!);
  for (const [, name] of behaviour.matchAll(/\b(\w+Icon)\b/g)) { const svg = scene.iconOf(name!); if (svg) icons.name(svg, 'icon'); }

  const text = `${made.join('\n')}\n${behaviour}`;
  const named = new Set([
    ...drawn,
    ...[...text.matchAll(/\bclass(?:Name)?(?: = |=|: )(["'])(.*?)\1/g)].flatMap(match => match[2]!.split(' ')),
    ...text.split('\n').filter(line => /class(Name|List)/.test(line)).flatMap(line => [...line.matchAll(/'([\w -]+)'/g)].flatMap(one => one[1]!.split(' '))),
  ]);
  // All of material's styles set a paragraph's type and margins, the elements' do not: a scene's are its own.
  const plainText = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].filter(tag => elements.some(element => element.tag === tag) || (tag === 'p' && /createElement\('p'\)/.test(behaviour)));
  const reset = plainText.length ? `${plainText.join(', ')} { margin: 0; font: inherit; letter-spacing: inherit; }\n` : '';
  const css = scene.css && reset + factoryRules(scene.css, selector => {
    const plain = selector.replace(/:not\([^)]*\)/g, '');
    return [...plain.matchAll(/\.([a-zA-Z][\w-]*)/g)].every(([, name]) => name!.startsWith('mtrl-') || named.has(name!))
      && [...plain.matchAll(/\[(data-[\w-]+)/g)].every(([, name]) => text.includes(` ${name}`) || text.includes(`dataset.${camel(name!.slice(5))}`));
  });
  const main = [...modules.get('material') ?? []].sort(), others = [...modules].filter(([from]) => from !== 'material');
  const imports = [
    ...(main.length ? [`import { ${main.join(', ')} } from 'material';`] : []),
    ...others.map(([from, set]) => `import { ${[...set].join(', ')} } from '${from}';`),
    // A part of a component's entry (`scaffold/navigation`) is styled with it.
    "import 'material/styles';", ...others.filter(([from]) => from.split('/').length === 3).map(([from]) => `import 'material/styles/${from.split('/').at(-1)}';`),
  ].map(line => line.length <= 120 ? line : line.replace('{ ', '{\n  ').replace(' }', ',\n}').replace(/, (?=create)/g, ',\n  '));
  return [
    imports.join('\n'), icons.imports().trimEnd() + (icons.declarations() ? `\n${icons.declarations().trimEnd()}` : ''), (scene.imports ?? []).join('\n'), text.includes('html`') || css ? HELPER : '',
    `// The scene: its components, and the page they stand in.\n${together(made)}`,
    css && `// Its styles.\ndocument.head.append(html\`\n  <style>\n${css.replace(/^(?=.)/gm, '    ').replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\n  </style>\n\`);`,
    [`document.body.append(${alone ? `${alone}.element` : 'app'});`, ...opening].join('\n'), ...does.flatMap(({ script, call: start }) => [script.code, start]),
  ].filter(Boolean).join('\n\n') + '\n';
}
