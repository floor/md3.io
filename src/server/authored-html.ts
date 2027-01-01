// A screen's real markup as its code (the owner, 2026-12-22: "the real code that generates this"): the authored tree
// the server renders from, indented, with each icon lifted out of its attribute into the script that sets it, as the
// playground's HTML code does (`import editIcon from './icons/edit.svg?raw'`; src/shared/icon-code.ts).
import { createIconNamer } from '../shared/icon-code';
import { drawingsIn } from './drawings';
import { eachOf, expression, isEach, isField } from './from-data';

export interface Element { tag: string; attrs: [string, string | null][]; children: Node[] }
export type Node = Element | string;

export const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'source']);
export const unescape = (value: string) => value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export function parse(markup: string): Node[] {
  const root: Element = { tag: '#root', attrs: [], children: [] };
  const stack = [root];
  // A quoted value may hold markup of its own (a search's avatar).
  for (const token of markup.split(/(<\/?[a-zA-Z!](?:"[^"]*"|'[^']*'|[^>"'])*>)/)) {
    if (!token) continue;
    const top = stack[stack.length - 1]!;
    if (token.startsWith('</')) { if (stack.length > 1) stack.pop(); continue; }
    if (token.startsWith('<')) {
      const [, tag = '', rest = ''] = /^<([a-zA-Z][\w-]*)([\s\S]*?)\/?>$/.exec(token) ?? [];
      const attrs: [string, string | null][] = [...rest.matchAll(/([^\s="']+)(?:=(?:"([^"]*)"|'([^']*)'))?/g)].map(([, name, value, single]) => [name!, value ?? single?.replace(/"/g, '&quot;') ?? null]);
      const element: Element = { tag, attrs, children: [] };
      top.children.push(element);
      if (!VOID.has(tag) && !token.endsWith('/>')) stack.push(element);
      continue;
    }
    if (token.trim()) top.children.push(token);
  }
  return root.children;
}

/** What stands beside a scene's markup (scene-code.ts): its rules, what it does, the functions that start it, the icons they set, and the imports of its data. */
export interface ScenePage { css: string; script: string; calls: readonly string[]; icons: readonly string[]; data?: readonly string[] }
/** What registers a markup's elements: the scaffold and the segmented button have entries of their own. */
export function registration(markup: string): { imports: string; calls: string } {
  const own = [['m-scaffold', 'defineScaffold', 'scaffold'], ['m-segmented-button', 'defineSegmentedButton', 'segmented-button']].filter(([tag]) => markup.includes(`<${tag}`));
  return {
    imports: `import { defineAll } from 'material/elements';\n${own.map(([, name, entry]) => `import { ${name} } from 'material/components/${entry}/element';\n`).join('')}import 'material/elements/css';\n${own.map(([, , entry]) => `import 'material/elements/css/${entry}';\n`).join('')}import 'material/styles/base';\n`,
    calls: `defineAll();\n${own.map(([, name]) => `${name}();\n`).join('')}`,
  };
}
/** The functions of a script that take the scene's element. */
export const startsOf = (script: string) => [...script.matchAll(/^function (\w+)\(app(?:, signal)?\)/gm)].map(match => match[1]!);

const quoted = (value: string) => value.replace(/"/g, '\\"');
/** A value of several lines stays on one of the code's. */
export const oneLine = (value: string) => value.replace(/\n/g, '&#10;');

/** A text among its siblings on one line: its spaces stay where a word follows or comes before (a <b>warm</b> layer). */
export const phrase = (text: string, index: number, siblings: readonly Node[]) => {
  const line = text.replace(/\s+/g, ' ');
  return `${index ? line : line.trimStart()}`.replace(index === siblings.length - 1 ? / $/ : /$^/, '');
};

/** The lines that fill the elements with their drawings: all a class finds, else all it finds within a part the markup names. */
function fillLines(drawings: string, filled: readonly Element[], elements: readonly Element[], parents: ReadonlyMap<Element, Element>, rootOf: (element: Element) => string): string[] {
  const attr = (element: Element, name: string) => element.attrs.find(([key]) => key === name)?.[1];
  const base = (element: Element) => { const own = attr(element, 'class')?.split(' ')[0]; return own ? `.${own}` : element.tag; };
  const within = (element: Element, part?: Element): boolean => !part || (parents.has(element) && (parents.get(element) === part || within(parents.get(element)!, part)));
  const line = (root: string, selector: string, count: number) => count > 1
    ? `  for (const element of ${root}.querySelectorAll('${selector}')) element.innerHTML = ${drawings};`
    : `  ${root}.querySelector('${selector}').innerHTML = ${drawings};`;
  const lines: string[] = [], left = new Set(filled);
  for (const element of filled) {
    if (!left.has(element)) continue;
    // What a template holds is found in it alone.
    const selector = base(element), root = rootOf(element);
    const found = (part?: Element) => elements.filter(one => base(one) === selector && rootOf(one) === root && within(one, part));
    // The whole scene, else the widest part around it with a hook, whose every such element has these drawings.
    const around: (Element | undefined)[] = [];
    for (let part = parents.get(element); part; part = parents.get(part)) around.unshift(part);
    for (const part of [undefined, ...around]) {
      const hook = part?.attrs.find(([name, value]) => name.startsWith('data-') && value);
      if (part && !hook) continue;
      const all = found(part);
      if (!all.every(one => filled.includes(one))) continue;
      lines.push(line(root, `${hook ? `[${hook[0]}="${quoted(unescape(hook[1]!))}"] ` : ''}${selector}`.replace(/'/g, "\\'"), all.length));
      for (const one of all) left.delete(one);
      break;
    }
    if (left.delete(element)) lines.push(`  ${root}.querySelectorAll('${selector}')[${found().indexOf(element)}].innerHTML = ${drawings};`);
  }
  return lines;
}

/** The authored markup, indented, its icons set by a module script; `note`, a comment on that script; `page`, a scene's rules and what it does (scene-code.ts). */
export function authoredHtml(markup: string, note = '', page?: ScenePage): string {
  const namer = createIconNamer();
  // What a template holds is reached through its content.
  const held = new Map<Element, string>();
  const hold = (nodes: readonly Node[], template = '') => {
    for (const node of nodes) if (typeof node !== 'string') {
      elements.push(node);
      if (template) held.set(node, template);
      const hook = node.attrs.find(([name]) => name.startsWith('data-'));
      hold(node.children, node.tag === 'template' ? `.querySelector('template${hook ? `[${hook[0]}${hook[1] ? `="${hook[1]}"` : ''}]` : ''}').content` : template);
    }
  };
  // An element that holds drawings only is written empty, and filled by the script.
  const parents = new Map<Element, Element>(), fills = new Map<string, Element[]>();
  const empty = (nodes: readonly Node[]) => {
    for (const node of nodes) if (typeof node !== 'string') {
      const drawings = drawingsIn(node, namer);
      if (drawings) { fills.set(drawings, [...fills.get(drawings) ?? [], node]); node.children = []; continue; }
      for (const child of node.children) if (typeof child !== 'string') parents.set(child, node);
      empty(node.children);
    }
  };
  // Each icon once per selector and attribute: every element it matches takes it.
  const sets = new Map<string, { selector: string; template: string; name: string; icon: string; at: number[]; all: number }>();
  const elements: Element[] = [];
  const open = (element: Element) => {
    const kept: string[] = [];
    const icons: [string, string][] = [];
    for (const [name, value] of element.attrs) {
      if (value !== null && unescape(value).trimStart().startsWith('<svg')) icons.push([name, value]);
      else kept.push(value === null ? ` ${name}` : ` ${name}="${oneLine(value)}"`);
    }
    if (icons.length) {
      // The element is found by what names it: its value, its label, its slot, else its variant.
      const key = ['value', 'aria-label', 'headline', 'slot', 'variant'].map(want => element.attrs.find(([name, value]) => name === want && value !== null)).find(Boolean);
      const selector = `${element.tag}${key ? `[${key[0]}="${quoted(unescape(key[1]!))}"]` : ''}`;
      for (const [name, value] of icons) {
        // Where it is among all the selector finds: one with nothing to name it is told by its place.
        const template = held.get(element) ?? '';
        const found = elements.filter(other => other.tag === element.tag && (held.get(other) ?? '') === template && (!key || other.attrs.some(([name, value]) => name === key[0] && value === key[1])));
        const icon = namer.name(unescape(value), name), id = [selector, name, template, icon].join('\n');
        const known = sets.get(id);
        if (known) known.at.push(found.indexOf(element));
        else sets.set(id, { selector: selector.replace(/'/g, "\\'"), template, name, icon, at: [found.indexOf(element)], all: found.length });
      }
    }
    return `<${element.tag}${kept.join('')}>`;
  };
  const inline = (node: Node): string => typeof node === 'string' ? node.trim() : `${open(node)}${node.children.map((child, index) => typeof child === 'string' ? phrase(child, index, node.children) : inline(child)).join('')}${VOID.has(node.tag) ? '' : `</${node.tag}>`}`;
  // An element holding only text and inline tags (a paragraph, a heading) stays on one line.
  const INLINE = new Set(['span', 'strong', 'em', 'b', 'i', 'small', 'a', 'code', 'br', 'abbr', 'time', 'u', 's', 'mark', 'kbd', 'sub', 'sup']);
  const flat = (element: Element): boolean => element.children.every(child => typeof child === 'string' || (INLINE.has(child.tag) && flat(child)));
  const print = (node: Node, depth: number): string[] => {
    const pad = '  '.repeat(depth);
    if (typeof node === 'string') return [pad + node.trim()];
    if (VOID.has(node.tag) || flat(node)) return [pad + inline(node)];
    return [pad + open(node), ...node.children.flatMap(child => print(child, depth + 1)), `${pad}</${node.tag}>`];
  };
  const nodes = parse(markup);
  // Rows from the data are made by the script, in the element they stand in: it is written empty.
  const loops: [parent: Element, each: Element][] = [];
  const unroll = (parent: Element) => {
    for (const child of parent.children) if (typeof child !== 'string') { if (isEach(child)) loops.push([parent, child]); else unroll(child); }
    parent.children = parent.children.filter(child => !isEach(child));
  };
  for (const node of nodes) if (typeof node !== 'string') unroll(node);
  empty(nodes);
  hold(nodes);
  const html = nodes.flatMap(node => print(node, 0)).join('\n');
  // The script finds its own root (a scaffold, a list) and names it so: a scaffold by its layout, so screens shown together each set theirs.
  const root = nodes.find((node): node is Element => typeof node !== 'string');
  const layout = root?.attrs.find(([name]) => name === 'layout')?.[1];
  // One of no component (an app, a card) by its class.
  const own = root && !root.tag.startsWith('m-') ? root.attrs.find(([name]) => name === 'class')?.[1]?.split(' ')[0] : undefined;
  const rootSelector = own ? `.${own}` : root ? `${root.tag}${layout ? `[layout="${quoted(unescape(layout))}"]` : ''}` : 'm-scaffold';
  const indented = (text: string) => text.replace(/^(?=.)/gm, '  ');
  const style = page?.css ? `\n<style>\n${indented(page.css)}\n</style>\n` : '';
  for (const icon of page?.icons ?? []) namer.name(icon, 'icon');
  if (!sets.size && !fills.size && !page) return `${html}\n${style}`;
  const name = (own ?? root?.tag ?? 'm-scaffold').replace(/^m-/, '').replace(/[-_]+/g, '-').replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
  const lines = [...sets.values()].flatMap(({ selector, template, name: attribute, icon, at, all }) => {
    const from = `${name}${template}`;
    if (at.length < all) return at.map(index => `  ${from}.querySelectorAll('${selector}')[${index}].setAttribute('${attribute}', ${icon});`);
    return all > 1
      ? `  for (const element of ${from}.querySelectorAll('${selector}')) element.setAttribute('${attribute}', ${icon});`
      : `  ${from}.querySelector('${selector}').setAttribute('${attribute}', ${icon});`;
  });
  for (const [parent, each] of loops) {
    const { of, as, row } = eachOf(each), label = parent.attrs.find(([key]) => key === 'aria-label')?.[1], own = parent.attrs.find(([key]) => key === 'class')?.[1]?.split(' ')[0];
    const made = (element: Element, called: string) => [`    const ${called} = document.createElement('${element.tag}');`,
      ...element.attrs.map(([key, value]) => `    ${called}.setAttribute('${key}', ${isField(value ?? '') ? expression(unescape(value!)) : `'${unescape(value ?? '').replace(/'/g, "\\'")}'`});`)];
    // What a row holds (a card's photo) is made beside it.
    const held = row.children.map(child => {
      if (typeof child === 'string' || child.children.length) throw new Error(`A row of ${of} holds more than elements of their own`);
      const called = child.tag === 'img' ? 'photo' : child.tag.replace(/^m-/, '').replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
      return { called, lines: made(child, called) };
    });
    if (new Set(held.map(({ called }) => called)).size < held.length) throw new Error(`A row of ${of} holds two of a kind`);
    lines.unshift(`  ${name}.querySelector('${label ? `${parent.tag}[aria-label="${label}"]` : own ? `.${own}` : parent.tag}').append(...${of}.map((${as}) => {`,
      ...made(row, 'row'), ...held.flatMap(child => child.lines), ...(held.length ? [`    row.append(${held.map(({ called }) => called).join(', ')});`] : []),
      '    return row;', '  }));');
  }
  for (const [drawings, filled] of fills) lines.push(...fillLines(drawings, filled, elements, parents, element => `${name}${held.get(element) ?? ''}`));
  const register = page && registration(markup);
  const data = page?.data?.length ? `${page.data.map(line => `  ${line}\n`).join('')}\n` : '';
  const icons = `${register ? `${indented(register.imports)}\n` : ''}${data}${sets.size || fills.size || page?.icons.length ? `${namer.imports('  ')}${namer.declarations('  ')}\n` : ''}`;
  const does = register ? `${lines.length ? '\n\n' : ''}  // Registered once the icons are set: a list takes its rows' buttons as they are.\n${indented(register.calls).trimEnd()}${page.script ? `\n\n${indented(page.script)}\n\n${page.calls.map(call => `  ${call}(${name});`).join('\n')}` : ''}` : '';
  return `${html}\n${style}\n<script type="module">\n${icons}${note ? `  // ${note}\n` : ''}  const ${name} = document.querySelector('${rootSelector.replace(/'/g, "\\'")}');\n${lines.join('\n')}${does}\n</script>\n`;
}
