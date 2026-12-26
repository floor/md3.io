// A screen's whole tree as code in every framework (the owner, 2026-12-24: "show the code, all the code"): the
// authored markup a scaffold screen renders from (authored-html.ts), written as React, Solid, Vue and Svelte
// components and as Vanilla code around the factory. The playground's generator (frameworks.ts) writes one
// component from its config; a screen is a tree of them and of plain elements, so it is written from the tree.
//
// Each framework as frameworks.ts writes it: React and Solid in JSX with camelCase props, Vue's `M` components with
// kebab-case attributes, Svelte's components with camelCase props. A slotted child keeps its `slot` attribute
// (Svelte spreads it, so it reaches the element). Icons are imported from their SVG files (icon-code.ts). The
// site's own data-* hooks (the playground's scripts) are left out: they are not the reader's code.
import { createIconNamer, type IconNamer } from '../shared/icon-code';
import { parse, unescape, VOID, type Element, type Node } from './authored-html';

type Framework = 'react' | 'solid' | 'vue' | 'svelte';
const PREFIX = 'm-';
/** A component with its own entry (material/<framework>/<entry>); the others come from material/<framework>. */
const ENTRIES = new Set(['scaffold']);
/** The panes and bars the scaffold places; the factory takes them as options, not as slotted children. */
const REGIONS = new Set(['top', 'bottom', 'leading', 'trailing', 'top-rail', 'bottom-rail']);
const INLINE = new Set(['span', 'strong', 'em', 'b', 'i', 'small', 'a', 'code', 'br', 'abbr', 'time']);

const camel = (name: string) => name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const pascal = (name: string) => camel(name).replace(/^./, c => c.toUpperCase());
const isComponent = (tag: string) => tag.startsWith(PREFIX);
const componentName = (tag: string, framework: Framework) => `${framework === 'vue' ? 'M' : ''}${pascal(tag.slice(PREFIX.length))}`;
const quoteJs = (value: string) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const isSvg = (value: string) => unescape(value).trimStart().startsWith('<svg');
const own = (element: Element) => element.attrs.filter(([name]) => !name.startsWith('data-'));

function attributes(element: Element, framework: Framework, icons: IconNamer): string {
  const component = isComponent(element.tag);
  return own(element).map(([raw, value]) => {
    const name = !component
      ? framework === 'react' && raw === 'class' ? 'className' : raw
      : framework === 'vue' || raw === 'slot' || raw === 'class' ? raw : camel(raw);
    if (raw === 'slot' && framework === 'svelte' && value !== null) return ` {...{ slot: ${quoteJs(value)} }}`;
    if (value === null) return ` ${name}`;
    if (isSvg(value)) {
      const icon = icons.name(unescape(value), raw);
      return framework === 'vue' ? ` :${name}="${icon}"` : ` ${name}={${icon}}`;
    }
    const text = unescape(value);
    // React's style is an object.
    if (framework === 'react' && raw === 'style') return ` style={{ ${text.split(';').filter(rule => rule.trim()).map(rule => { const [property, ...rest] = rule.split(':'); return `${camel(property!.trim())}: ${quoteJs(rest.join(':').trim())}`; }).join(', ')} }}`;
    // JSX and Svelte read braces in a quoted value; Vue's attribute is HTML.
    if (framework !== 'vue' && /["{}]/.test(text)) return ` ${name}={${quoteJs(text)}}`;
    return ` ${name}="${framework === 'vue' ? value : text}"`;
  }).join('');
}

const escapeText = (text: string, framework: Framework) => {
  const plain = unescape(text);
  if (framework === 'vue') return plain.replace(/\{\{/g, '{{ \'{{\' }}').replace(/</g, '&lt;');
  // JSX and Svelte: braces and angle brackets as expressions.
  return plain.replace(/[{}<>]/g, c => `{'${c}'}`);
};

function writeTree(nodes: readonly Node[], framework: Framework, icons: IconNamer, depth: number, used: Set<string>): string[] {
  const tagOf = (element: Element) => {
    if (!isComponent(element.tag)) return element.tag;
    used.add(element.tag);
    return componentName(element.tag, framework);
  };
  const flat = (element: Element): boolean => element.children.every(child => typeof child === 'string' || (INLINE.has(child.tag) && flat(child)));
  const inline = (node: Node): string => {
    if (typeof node === 'string') return escapeText(node.trim(), framework);
    const tag = tagOf(node);
    const attrs = attributes(node, framework, icons);
    const body = node.children.map(inline).join('');
    // JSX closes an empty element on itself; Vue and Svelte too for components, not for HTML's own.
    if (!body && (framework === 'react' || framework === 'solid' || isComponent(node.tag) || VOID.has(node.tag))) return `<${tag}${attrs} />`;
    return `<${tag}${attrs}>${body}</${tag}>`;
  };
  const pad = '  '.repeat(depth);
  return nodes.flatMap(node => {
    if (typeof node === 'string') return [pad + escapeText(node.trim(), framework)];
    if (VOID.has(node.tag) || flat(node)) return [pad + inline(node)];
    const tag = tagOf(node);
    return [`${pad}<${tag}${attributes(node, framework, icons)}>`, ...writeTree(node.children, framework, icons, depth + 1, used), `${pad}</${tag}>`];
  });
}

function imports(used: ReadonlySet<string>, framework: Framework, indent = ''): string {
  const names = [...used].map(tag => ({ tag, name: componentName(tag, framework), entry: ENTRIES.has(tag.slice(PREFIX.length)) ? tag.slice(PREFIX.length) : '' }));
  const lines = names.filter(item => item.entry).map(item => framework === 'svelte'
    ? `${indent}import ${item.name} from 'material/svelte/${item.entry}';`
    : `${indent}import { ${item.name} } from 'material/${framework}/${item.entry}';`);
  const shared = names.filter(item => !item.entry).map(item => item.name).sort();
  if (shared.length) lines.push(`${indent}import { ${shared.join(', ')} } from 'material/${framework}';`);
  return `${lines.join('\n')}\n`;
}

/** What a list-detail screen does that its tree does not show: the code view's note on it (playground and post). */
export const LIST_DETAIL_NOTE = "Choosing a message opens it: the scaffold's show('detail'); Back is its dismiss().";

export interface TreeCodeOptions {
  /** A comment about behaviour the tree does not show (a list-detail screen's show and dismiss), in each language. */
  note?: string;
}

/** The markup's tree in each framework, and in Vanilla around the factory when its root is a scaffold. */
export function treeCodes(markup: string, options: TreeCodeOptions = {}): Record<Framework | 'vanilla', string> {
  const nodes = parse(markup);
  const jsx = (framework: 'react' | 'solid') => {
    const icons = createIconNamer();
    const used = new Set<string>();
    const tree = writeTree(nodes, framework, icons, 2, used).join('\n');
    const note = options.note ? `  // ${options.note}\n` : '';
    return `${imports(used, framework)}${icons.imports() ? `\n${icons.imports()}` : ''}${icons.declarations() ? `\n${icons.declarations()}` : ''}\nexport function Example() {\n${note}  return (\n${tree}\n  );\n}\n`;
  };
  const vue = () => {
    const icons = createIconNamer();
    const used = new Set<string>();
    const tree = writeTree(nodes, 'vue', icons, 1, used).join('\n');
    const note = options.note ? `  <!-- ${options.note} -->\n` : '';
    return `<script setup lang="ts">\n${imports(used, 'vue')}${icons.imports() ? `\n${icons.imports()}` : ''}${icons.declarations() ? `\n${icons.declarations()}` : ''}</script>\n\n<template>\n${note}${tree}\n</template>\n`;
  };
  const svelte = () => {
    const icons = createIconNamer();
    const used = new Set<string>();
    const tree = writeTree(nodes, 'svelte', icons, 0, used).join('\n');
    const note = options.note ? `<!-- ${options.note} -->\n` : '';
    return `<script lang="ts">\n${imports(used, 'svelte', '  ')}${icons.imports('  ') ? `\n${icons.imports('  ')}` : ''}${icons.declarations('  ') ? `\n${icons.declarations('  ')}` : ''}</script>\n\n${note}${tree}\n`;
  };
  return { vanilla: vanilla(nodes, options), react: jsx('react'), solid: jsx('solid'), vue: vue(), svelte: svelte() };
}

/**
 * Vanilla: the scaffold from its factory, each pane and bar its own element built from its markup (the material
 * elements, registered once), and the icons set on them; the scaffold places them by its options.
 */
function vanilla(nodes: readonly Node[], options: TreeCodeOptions): string {
  const root = nodes.find((node): node is Element => typeof node !== 'string' && node.tag === `${PREFIX}scaffold`);
  if (!root) return '';
  const icons = createIconNamer();
  const settings: string[] = [];
  const parts: { name: string; slot: string; element: Element }[] = [];
  for (const [name, value] of own(root)) {
    if (value === null) settings.push(`  ${camel(name)}: true,`);
    else if (!name.endsWith('-label')) settings.push(`  ${camel(name)}: ${quoteJs(unescape(value))},`);
  }
  const labels = own(root).filter(([name, value]) => name.endsWith('-label') && value !== null)
    .map(([name, value]) => `${camel(name.slice(0, -'-label'.length))}: ${quoteJs(unescape(value!))}`);
  for (const child of root.children) {
    if (typeof child === 'string') continue;
    const slot = child.attrs.find(([name]) => name === 'slot')?.[1];
    if (!slot) continue;
    const base = REGIONS.has(slot) ? camel(child.tag.replace(PREFIX, '')) : camel(slot);
    parts.push({ name: parts.some(part => part.name === base) ? `${base}${parts.length}` : base, slot, element: child });
  }
  // Each part's markup without its slot (the factory places it) and its icons, which are set after.
  const iconLines: string[] = [];
  const markupOf = (element: Element, depth: number, owner: string, top: boolean): string[] => {
    const pad = '  '.repeat(depth);
    const kept = own(element).filter(([name, value]) => !(top && name === 'slot') && !(value !== null && isSvg(value)));
    for (const [name, value] of own(element)) {
      if (value === null || !isSvg(value)) continue;
      const key = ['value', 'aria-label', 'headline', 'slot', 'variant'].map(want => element.attrs.find(([n, v]) => n === want && v !== null)).find(Boolean);
      const selector = `${element.tag}${key ? `[${key[0]}="${unescape(key[1]!).replace(/"/g, '\\"')}"]` : ''}`;
      const target = top ? owner : `${owner}.querySelector(${quoteJs(selector)})`;
      iconLines.push(`${target}.setAttribute('${name}', ${icons.name(unescape(value), name)});`);
    }
    const open = `<${element.tag}${kept.map(([name, value]) => value === null ? ` ${name}` : ` ${name}="${value}"`).join('')}>`;
    const flat = element.children.every(child => typeof child === 'string' || INLINE.has(child.tag));
    if (VOID.has(element.tag)) return [pad + open];
    if (flat) return [`${pad}${open}${element.children.map(child => typeof child === 'string' ? child.trim() : inlineHtml(child)).join('')}</${element.tag}>`];
    return [pad + open, ...element.children.flatMap(child => typeof child === 'string' ? [`${pad}  ${child.trim()}`] : markupOf(child, depth + 1, owner, false)), `${pad}</${element.tag}>`];
  };
  const blocks = parts.map(({ name, element }) => `const ${name} = html(\`\n${markupOf(element, 1, name, true).join('\n').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\n\`);`);
  const panes = parts.filter(part => !REGIONS.has(part.slot));
  const regions = parts.filter(part => REGIONS.has(part.slot));
  return "import { createScaffold } from 'material/components/scaffold';\n"
    + "import { defineAll } from 'material/elements';\nimport 'material/elements/css';\nimport 'material/styles/base';\nimport 'material/styles/scaffold';\n"
    + (icons.imports() || iconLines.length ? `\n${icons.imports()}${icons.declarations()}` : '')
    + '\n// The panes hold material elements: register them once.\ndefineAll();\n\n'
    + "const html = (markup) => {\n  const template = document.createElement('template');\n  template.innerHTML = markup.trim();\n  return template.content.firstElementChild;\n};\n\n"
    + `${blocks.join('\n')}\n${iconLines.length ? `\n${iconLines.join('\n')}\n` : ''}`
    + `\nconst scaffold = createScaffold({\n${settings.join('\n')}${settings.length ? '\n' : ''}  panes: { ${panes.map(part => part.slot === part.name ? part.name : `${part.slot}: ${part.name}`).join(', ')} },\n`
    + (labels.length ? `  labels: { ${labels.join(', ')} },\n` : '')
    + regions.map(part => `  ${camel(part.slot)}: ${part.name},\n`).join('')
    + '});\ndocument.body.append(scaffold.element);\n'
    + (options.note ? `\n// ${options.note}\n` : '');
}

const inlineHtml = (element: Element): string =>
  `<${element.tag}${own(element).map(([name, value]) => value === null ? ` ${name}` : ` ${name}="${value}"`).join('')}>${element.children.map(child => typeof child === 'string' ? child.trim() : inlineHtml(child)).join('')}${VOID.has(element.tag) ? '' : `</${element.tag}>`}`;
