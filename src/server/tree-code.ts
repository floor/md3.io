// A screen's whole tree as code in every framework (the owner, 2026-12-24: "show the code, all the code"): the
// authored markup a scaffold screen renders from (authored-html.ts), written as React, Solid, Vue and Svelte
// components, and in Vanilla from the factories. The playground's generator (frameworks.ts) writes one
// component from its config; a screen is a tree of them and of plain elements, so it is written from the tree.
//
// Each framework as frameworks.ts writes it: React and Solid in JSX with camelCase props, Vue's `M` components with
// kebab-case attributes, Svelte's components with camelCase props. A slotted child keeps its `slot` attribute
// (Svelte spreads it, so it reaches the element). Icons are imported from their SVG files (icon-code.ts). The
// site's own data-* hooks (the playground's scripts) are left out: they are not the reader's code.
import { describe, elements } from 'material/elements';
import { segmentedButtonElement } from 'material/components/segmented-button/element';
import { createIconNamer, type IconNamer } from '../shared/icon-code';
import { drawingsIn } from './drawings';
import { eachOf, expression, isEach, isField } from './from-data';
import { factoryCode } from './factory-code';
import { oneLine, parse, phrase, unescape, VOID, type Element, type Node, type ScenePage } from './authored-html';

type Framework = 'react' | 'solid' | 'vue' | 'svelte';
const PREFIX = 'm-';
/** A component with its own entry (material/<framework>/<entry>); the others come from material/<framework>. */
/** HTML's own attributes React spells its way. */
const REACT_NAMES: Record<string, string> = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex', contenteditable: 'contentEditable', spellcheck: 'spellCheck', autocomplete: 'autoComplete', maxlength: 'maxLength', readonly: 'readOnly', novalidate: 'noValidate' };
const ENTRIES = new Map([['scaffold', 'scaffold'], ['segmented-button', 'segmented-button'], ['segment', 'segmented-button']]);
const INLINE = new Set(['span', 'strong', 'em', 'b', 'i', 'small', 'a', 'code', 'br', 'abbr', 'time', 'u', 's', 'mark', 'kbd', 'sub', 'sup']);

const camel = (name: string) => name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const pascal = (name: string) => camel(name).replace(/^./, c => c.toUpperCase());
const isComponent = (tag: string) => tag.startsWith(PREFIX);
const componentName = (tag: string, framework: Framework) => `${framework === 'vue' ? 'M' : ''}${pascal(tag.slice(PREFIX.length))}`;
const quoteJs = (value: string) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
const isSvg = (value: string) => unescape(value).trimStart().startsWith('<svg');
/** A scene keeps the hooks its script or its rules name (scene-code.ts leaves the others out). */
let keepsHooks = false;
const own = (element: Element) => keepsHooks ? element.attrs : element.attrs.filter(([name]) => !name.startsWith('data-'));

/**
 * What each component starts with and the reader then changes: as a plain prop it would be held at that (docs/components/react.md,
 * controlled), so a switch would go back at each press. It takes the `default` prefix; what nobody changes here keeps its name.
 */
const FIXED = new Set(['anchor', 'disabled', 'label-position', 'label-align']);
const STARTS = new Map([...Object.values(elements), segmentedButtonElement].map(({ spec }) => [`${PREFIX}${spec.name}`, new Set([...describe(spec).shadowedBy.keys()].filter(name => !FIXED.has(name)))]));

const NUMBERS = /^-?[\d.]+(,-?[\d.]+)*$/;

function attributes(element: Element, framework: Framework, icons: IconNamer): string {
  const component = isComponent(element.tag);
  return own(element).map(([raw, value]) => {
    const name = STARTS.get(element.tag)?.has(raw) ? framework === 'vue' ? `default-${raw}` : `default${pascal(raw)}` : !component
      ? framework === 'react' ? REACT_NAMES[raw] ?? raw : raw
      : framework === 'vue' || raw === 'slot' || raw === 'class' || raw === 'id' || raw.startsWith('data-') ? raw : camel(raw);
    if (raw === 'slot' && framework === 'svelte' && value !== null) return ` {...{ slot: ${quoteJs(value)} }}`;
    // React warns of a text it wrote that the reader edits, which is what the scene is for.
    if (framework === 'react' && raw === 'contenteditable') return value === 'false' ? ' contentEditable={false}' : ' contentEditable suppressContentEditableWarning';
    if (value === null) return ` ${name}`;
    if (isField(value)) return framework === 'vue' ? ` :${name}="${expression(value)}"` : ` ${name}={${expression(unescape(value))}}`;
    if (isSvg(value)) {
      const icon = icons.name(unescape(value), raw);
      return framework === 'vue' ? ` :${name}="${icon}"` : ` ${name}={${icon}}`;
    }
    const text = unescape(value);
    // React's style is an object.
    if (framework === 'react' && raw === 'style') return ` style={{ ${text.split(';').filter(rule => rule.trim()).map(rule => { const [property, ...rest] = rule.split(':'); return `${camel(property!.trim())}: ${quoteJs(rest.join(':').trim())}`; }).join(', ')} }}`;
    // A scroll field's numbers are numbers: as a property, a text is not among them.
    if (element.tag === 'm-scroll-field' && ((raw === 'value' && element.attrs.some(([key, list]) => key === 'values' && NUMBERS.test(list ?? ''))) || raw === 'values') && NUMBERS.test(text)) {
      const numbers = raw === 'values' ? `[${text.split(',').join(', ')}]` : text;
      return framework === 'vue' ? ` :${name}="${numbers}"` : ` ${name}={${numbers}}`;
    }
    // JSX and Svelte read braces in a quoted value; Vue's attribute is HTML.
    if (framework !== 'vue' && /["{}]/.test(text)) return ` ${name}={${quoteJs(text)}}`;
    return ` ${name}="${oneLine(framework === 'vue' ? value : text)}"`;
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
    // Solid makes a template's content apart, where its components have no place: hidden, it waits as well.
    if (framework === 'solid' && element.tag === 'template') return 'div hidden';
    if (!isComponent(element.tag)) return element.tag;
    used.add(element.tag);
    return componentName(element.tag, framework);
  };
  // An element that holds drawings only takes them from their files, each framework in its way.
  const filled = (element: Element): string | null => {
    const drawings = drawingsIn(element, icons);
    if (!drawings) return null;
    const open = `${element.tag}${attributes(element, framework, icons)}`;
    return framework === 'react' ? `<${open} dangerouslySetInnerHTML={{ __html: ${drawings} }} />` : framework === 'solid' ? `<${open} innerHTML={${drawings}} />`
      : framework === 'vue' ? `<${open} v-html="${drawings}"></${element.tag}>` : `<${open}>{@html ${drawings}}</${element.tag}>`;
  };
  const flat = (element: Element): boolean => element.children.every(child => typeof child === 'string' || (INLINE.has(child.tag) && (flat(child) || !!drawingsIn(child, icons))));
  const inline = (node: Node): string => {
    if (typeof node === 'string') return escapeText(node.trim(), framework);
    const drawn = filled(node);
    if (drawn) return drawn;
    const tag = tagOf(node);
    const attrs = attributes(node, framework, icons);
    const body = node.children.map((child, index) => typeof child === 'string' ? escapeText(phrase(child, index, node.children), framework) : inline(child)).join('');
    // JSX closes an empty element on itself; Vue and Svelte too for components, not for HTML's own.
    if (!body && (framework === 'react' || framework === 'solid' || isComponent(node.tag) || VOID.has(node.tag))) return `<${tag}${attrs} />`;
    return `<${tag}${attrs}>${body}</${tag.split(' ')[0]}>`;
  };
  const pad = '  '.repeat(depth);
  // A row for each entry of the data, as the framework repeats one.
  const each = (node: Element): string[] => {
    const { of, as, row } = eachOf(node);
    const rows = (by: number, mark = '') => writeTree([row], framework, icons, depth + by, used).map((line, at) => at || !mark ? line : line.replace(/^(\s*<[\w-]+)/, (_, open: string) => `${open} ${mark}`));
    if (framework === 'vue') return rows(0, `v-for="${as} in ${of}" :key="${as}.id"`);
    if (framework === 'svelte') return [`${pad}{#each ${of} as ${as} (${as}.id)}`, ...rows(1), `${pad}{/each}`];
    if (framework === 'solid') return [`${pad}<For each={${of}}>`, `${pad}  {(${as}) => (`, ...rows(2), `${pad}  )}`, `${pad}</For>`];
    return [`${pad}{${of}.map((${as}) => (`, ...rows(1, `key={${as}.id}`), `${pad}))}`];
  };
  return nodes.flatMap(node => {
    if (isEach(node)) return each(node);
    if (typeof node === 'string') return [pad + escapeText(node.trim(), framework)];
    if (VOID.has(node.tag) || flat(node) || drawingsIn(node, icons)) return [pad + inline(node)];
    const tag = tagOf(node);
    return [`${pad}<${tag}${attributes(node, framework, icons)}>`, ...writeTree(node.children, framework, icons, depth + 1, used), `${pad}</${tag.split(' ')[0]}>`];
  });
}

function imports(used: ReadonlySet<string>, framework: Framework, indent = ''): string {
  const names = [...used].map(tag => ({ tag, name: componentName(tag, framework), entry: ENTRIES.get(tag.slice(PREFIX.length)) ?? '', own: tag.slice(PREFIX.length) }));
  const lines = names.filter(item => item.entry).map(item => framework === 'svelte'
    ? `${indent}import ${item.name} from 'material/svelte/${item.own}';`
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
  /** A scene's rules and what it does (scene-code.ts), on its root element. */
  page?: ScenePage;
}

/** The markup's tree in each framework, and in Vanilla when its root is a scaffold. */
export function treeCodes(markup: string, options: TreeCodeOptions = {}): Record<Framework | 'vanilla', string> {
  if (options.page) return pageCodes(parse(markup), options.page);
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
 * A scene: its tree, its rules, and its script run on its root once it is there. React and Solid hold the rules in a
 * `<style>` of their own; Vue and Svelte in the component's, not scoped, as they reach into material's components.
 */
function pageCodes(nodes: readonly Node[], { css, script, calls, icons: extra, data = [] }: ScenePage): Record<Framework | 'vanilla', string> {
  const indented = (text: string, pad = '  ') => text.replace(/^(?=.)/gm, pad);
  const written = (framework: Framework, depth: number, indent: string) => {
    const icons = createIconNamer(), used = new Set<string>();
    const root = framework === 'vue' ? ' ref="root"' : framework === 'svelte' ? ' bind:this={root}' : ' ref={root}';
    keepsHooks = true;
    const tree = writeTree(nodes, framework, icons, depth, used).join('\n');
    keepsHooks = false;
    for (const icon of extra) icons.name(icon, 'icon');
    const head = `${imports(used, framework, indent)}${icons.imports(indent) ? `\n${icons.imports(indent)}` : ''}${icons.declarations(indent) ? `\n${icons.declarations(indent)}` : ''}${data.length ? `\n${data.map(line => `${indent}${line}\n`).join('')}` : ''}`;
    return { head, tree: script ? tree.replace(/^(\s*<[\w-]+)/, (_, open: string) => open + root) : tree };
  };
  // What the scene listens to and has running ends with the signal, as its component goes (or React mounts it twice).
  const stops = /\bsignal\b/.test(script), made = 'const stop = new AbortController();';
  const run = (root: string, pad: string) => calls.map(call => `${pad}${call}(${root}${new RegExp(`function ${call}\\(\\w+, signal\\)`).test(script) ? ', stop.signal' : ''});\n`).join('');
  const start = (root: string) => `() => {\n${stops ? `    ${made}\n` : ''}${run(root, '    ')}${stops ? '    return () => stop.abort();\n' : ''}  }`;
  const jsx = (framework: 'react' | 'solid') => {
    const { head, tree } = written(framework, css ? 3 : 2, '');
    const from = framework === 'react' ? "import { useEffect, useRef } from 'react';\n" : `import { ${tree.includes('<For ') ? 'For, ' : ''}${stops ? 'onCleanup, ' : ''}onMount } from 'solid-js';\n`;
    const hooks = framework === 'react' ? `  const root = useRef(null);\n  useEffect(${start('root.current')}, []);\n`
      : `  let root;\n${stops ? `  ${made}\n` : ''}  // Solid mounts the app before its components: it starts once they are there.\n  onMount(() => queueMicrotask(() => {\n${run('root', '    ')}  }));\n${stops ? '  onCleanup(() => stop.abort());\n' : ''}`;
    const body = css ? `    <>\n${tree}\n      <style>{styles}</style>\n    </>` : tree;
    return `${script ? from : ''}${head}\nexport function Example() {\n${script ? hooks : ''}  return (\n${body}\n  );\n}\n`
      + (script ? `\n${script}\n` : '') + (css ? `\nconst styles = \`\n${indented(css.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${'))}\n\`;\n` : '');
  };
  const vue = written('vue', 1, ''), svelte = written('svelte', 0, '  ');
  return {
    vanilla: '', react: jsx('react'), solid: jsx('solid'),
    vue: `<script setup lang="ts">\n${script ? `import { ${stops ? 'onBeforeUnmount, ' : ''}onMounted, ref } from 'vue';\n` : ''}${vue.head}${script ? `\nconst root = ref();\n${stops ? `${made}\n` : ''}onMounted(() => {\n${run('root.value', '  ')}});\n${stops ? 'onBeforeUnmount(() => stop.abort());\n' : ''}\n${script}\n` : ''}</script>\n\n<template>\n${vue.tree}\n</template>\n${css ? `\n<style>\n${css}\n</style>\n` : ''}`,
    svelte: `<script lang="ts">\n${script ? "  import { onMount } from 'svelte';\n" : ''}${svelte.head}${script ? `\n  let root;\n  onMount(${start('root')});\n\n${indented(script)}\n` : ''}</script>\n\n${svelte.tree}\n${css ? `\n<style>\n  :global {\n${indented(css, '    ')}\n  }\n</style>\n` : ''}`,
  };
}

/** Vanilla: the whole tree from the factories (factory-code), when its root is a scaffold; any other is its caller's. */
function vanilla(nodes: readonly Node[], options: TreeCodeOptions): string {
  const root = nodes.find((node): node is Element => typeof node !== 'string' && node.tag === `${PREFIX}scaffold`);
  const code = root && factoryCode({ nodes: [root], css: '', scripts: [], iconOf: () => undefined });
  return code ? code + (options.note ? `\n// ${options.note}\n` : '') : '';
}
