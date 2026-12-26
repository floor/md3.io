// A screen's real markup as its code (the owner, 2026-12-22: "the real code that generates this"): the authored tree
// the server renders from, indented, with each icon lifted out of its attribute into the script that sets it, as the
// playground's HTML code does (`import editIcon from './icons/edit.svg?raw'`; src/shared/icon-code.ts).
import { createIconNamer } from '../shared/icon-code';

export interface Element { tag: string; attrs: [string, string | null][]; children: Node[] }
export type Node = Element | string;

export const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'source']);
export const unescape = (value: string) => value.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export function parse(markup: string): Node[] {
  const root: Element = { tag: '#root', attrs: [], children: [] };
  const stack = [root];
  for (const token of markup.split(/(<[^>]+>)/)) {
    if (!token) continue;
    const top = stack[stack.length - 1]!;
    if (token.startsWith('</')) { if (stack.length > 1) stack.pop(); continue; }
    if (token.startsWith('<')) {
      const [, tag = '', rest = ''] = /^<([a-zA-Z][\w-]*)([\s\S]*?)\/?>$/.exec(token) ?? [];
      const attrs: [string, string | null][] = [...rest.matchAll(/([^\s=]+)(?:="([^"]*)")?/g)].map(([, name, value]) => [name!, value ?? null]);
      const element: Element = { tag, attrs, children: [] };
      top.children.push(element);
      if (!VOID.has(tag) && !token.endsWith('/>')) stack.push(element);
      continue;
    }
    if (token.trim()) top.children.push(token);
  }
  return root.children;
}

const quoted = (value: string) => value.replace(/"/g, '\\"');

/** The authored markup, indented, its icons set by a module script; `note`, a comment on that script. */
export function authoredHtml(markup: string, note = ''): string {
  const namer = createIconNamer();
  // Each icon once per selector and attribute: every element it matches takes it.
  const sets = new Map<string, { name: string; icon: string; count: number }>();
  const open = (element: Element) => {
    const kept: string[] = [];
    const icons: [string, string][] = [];
    for (const [name, value] of element.attrs) {
      if (value !== null && unescape(value).trimStart().startsWith('<svg')) icons.push([name, value]);
      else kept.push(value === null ? ` ${name}` : ` ${name}="${value}"`);
    }
    if (icons.length) {
      // The element is found by what names it: its value, its label, its slot, else its variant.
      const key = ['value', 'aria-label', 'headline', 'slot', 'variant'].map(want => element.attrs.find(([name, value]) => name === want && value !== null)).find(Boolean);
      const selector = `${element.tag}${key ? `[${key[0]}="${quoted(unescape(key[1]!))}"]` : ''}`;
      for (const [name, value] of icons) {
        const key = `${selector}\n${name}`;
        const known = sets.get(key);
        if (known) known.count++;
        else sets.set(key, { name, icon: namer.name(unescape(value), name), count: 1 });
      }
    }
    return `<${element.tag}${kept.join('')}>`;
  };
  const inline = (node: Node): string => typeof node === 'string' ? node.trim() : `${open(node)}${node.children.map(inline).join('')}${VOID.has(node.tag) ? '' : `</${node.tag}>`}`;
  // An element holding only text and inline tags (a paragraph, a heading) stays on one line.
  const INLINE = new Set(['span', 'strong', 'em', 'b', 'i', 'small', 'a', 'code', 'br', 'abbr', 'time']);
  const flat = (element: Element): boolean => element.children.every(child => typeof child === 'string' || (INLINE.has(child.tag) && flat(child)));
  const print = (node: Node, depth: number): string[] => {
    const pad = '  '.repeat(depth);
    if (typeof node === 'string') return [pad + node.trim()];
    if (VOID.has(node.tag) || flat(node)) return [pad + inline(node)];
    return [pad + open(node), ...node.children.flatMap(child => print(child, depth + 1)), `${pad}</${node.tag}>`];
  };
  const nodes = parse(markup);
  const html = nodes.flatMap(node => print(node, 0)).join('\n');
  // The script finds its own root (a scaffold, a list) and names it so: a scaffold by its layout, so screens shown together each set theirs.
  const root = nodes.find((node): node is Element => typeof node !== 'string');
  const layout = root?.attrs.find(([name]) => name === 'layout')?.[1];
  const rootSelector = root ? `${root.tag}${layout ? `[layout="${quoted(unescape(layout))}"]` : ''}` : 'm-scaffold';
  if (!sets.size) return `${html}\n`;
  const name = (root?.tag ?? 'm-scaffold').replace(/^m-/, '').replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
  const lines = [...sets].map(([key, { name: attribute, icon, count }]) => {
    const selector = key.split('\n')[0]!.replace(/'/g, "\\'");
    return count > 1
      ? `  for (const element of ${name}.querySelectorAll('${selector}')) element.setAttribute('${attribute}', ${icon});`
      : `  ${name}.querySelector('${selector}').setAttribute('${attribute}', ${icon});`;
  });
  return `${html}\n\n<script type="module">\n${namer.imports('  ')}${namer.declarations('  ')}\n${note ? `  // ${note}\n` : ''}  const ${name} = document.querySelector('${rootSelector.replace(/'/g, "\\'")}');\n${lines.join('\n')}\n</script>\n`;
}
