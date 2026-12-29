// Several values' code as one example (a playground's set: a property's values on one stage). Each value's code
// comes from the generator (example-block.ts); this joins them: the imports once, the elements in order.
import type { Framework } from '../shared/frameworks';

export interface CodePiece {
  /** The value's id, which names its variable: `filled` is `filledButton`. */
  label: string;
  code: Partial<Record<Framework, string>>;
}

export interface CodeParent {
  /** The parent element's generated code in each framework (from exampleCode). */
  code: Partial<Record<Framework, string>>;
  /** The Vanilla config property that takes the child component instances (`fields`). */
  childrenKey: string;
}

const RESERVED = new Set(['break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'export', 'extends', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new', 'return', 'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield']);

/** Wraps `inner` (already indented at `innerDepth`) inside a parent element tag (`<Tag ... />` or `<Tag ...></Tag>`). */
function wrapTag(parentBody: string, inner: string, outerDepth: number): string {
  const trimmed = parentBody.trim();
  const selfClosing = /^<([A-Za-z][\w-]*)([\s\S]*?)\s*\/>$/.exec(trimmed);
  if (selfClosing) {
    const pad = ' '.repeat(outerDepth);
    return `${pad}<${selfClosing[1]}${selfClosing[2]}>\n${inner}\n${pad}</${selfClosing[1]}>`;
  }
  const paired = /^<([A-Za-z][\w-]*)([\s\S]*?)><\/\1>$/.exec(trimmed);
  if (paired) {
    const pad = ' '.repeat(outerDepth);
    return `${pad}<${paired[1]}${paired[2]}>\n${inner}\n${pad}</${paired[1]}>`;
  }
  throw new Error(`codeSet: cannot wrap children inside parent markup: ${trimmed}`);
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const camel = (text: string) => text.replace(/[-_ ]+(\w)/g, (_, c: string) => c.toUpperCase());
const unique = (lines: string[]) => [...new Set(lines)];
const indentOf = (lines: string[]) => Math.min(...lines.filter(line => line.trim()).map(line => line.length - line.trimStart().length));
/** A block's lines at `depth` spaces. */
const at = (text: string, depth: number) => {
  const lines = text.replace(/^\n+|\s+$/g, '').split('\n');
  const own = indentOf(lines);
  return lines.map(line => line.trim() ? ' '.repeat(depth) + line.slice(own) : '').join('\n');
};

/** State a piece declares (`selected`), renamed after its value where several pieces declare one. */
function renameState(pieces: { label: string; text: string }[]): { label: string; text: string }[] {
  const STATE = /const \[(\w+), (\w+)\] = |(?:const|let) (\w+) = (?:ref|\$state)\(/g;
  const names = pieces.flatMap(piece => [...piece.text.matchAll(STATE)].map(match => match[1] ?? match[3]!));
  return pieces.map(piece => {
    let { text } = piece;
    for (const match of piece.text.matchAll(STATE)) {
      const name = match[1] ?? match[3]!, setter = match[2];
      if (names.filter(other => other === name).length < 2) continue;
      const renamed = `${camel(piece.label)}${capital(name)}`;
      text = text
        .replace(new RegExp(`(const \\[|const |let )${name}\\b`), `$1${renamed}`)
        .replace(new RegExp(`\\{${name}(\\(\\))?\\}`, 'g'), `{${renamed}$1}`)
        .replace(new RegExp(`v-model="${name}"`, 'g'), `v-model="${renamed}"`)
        .replace(new RegExp(`bind:${name}(?=[\\s>/])`, 'g'), `bind:${name}={${renamed}}`);
      if (setter) text = text.replace(new RegExp(`\\b${setter}\\b`, 'g'), `set${capital(renamed)}`);
    }
    return { ...piece, text };
  });
}

/** Script lines: the named imports of one module as one line, the others once each, in order. */
function mergeImports(lines: string[]): string[] {
  const modules = new Map<string, Set<string>>();
  for (const line of lines) {
    const named = /^import \{ (.+) \} from '([^']+)';$/.exec(line);
    if (named) { const set = modules.get(named[2]!) ?? new Set(); named[1]!.split(', ').forEach(name => set.add(name)); modules.set(named[2]!, set); }
  }
  const written = new Set<string>();
  return unique(lines.map(line => {
    const named = /^import \{ (.+) \} from '([^']+)';$/.exec(line);
    if (!named) return line;
    if (written.has(named[2]!)) return '';
    written.add(named[2]!);
    return `import { ${[...modules.get(named[2]!)!].join(', ')} } from '${named[2]}';`;
  }).filter(Boolean));
}

/** A script's top: its package imports, then its icons, then its state. */
function scriptOf(texts: string[]): string {
  const lines = texts.flatMap(text => text.split('\n').map(line => line.trim()).filter(Boolean));
  const imports = mergeImports(lines.filter(line => line.startsWith('import ') && !line.includes('?raw')));
  const icons = unique(lines.filter(line => line.startsWith('import ') && line.includes('?raw')));
  const rest = unique(lines.filter(line => !line.startsWith('import ')));
  return [imports.join('\n'), icons.join('\n'), rest.join('\n')].filter(Boolean).join('\n\n');
}

function jsx(pieces: { label: string; text: string }[], parentText?: string): string {
  const parts = renameState(pieces).map(({ text }) => {
    const match = /^([\s\S]*?)export function Example\(\) \{\n([\s\S]*?) {2}return \(\n([\s\S]*?)\n {2}\);\n\}/.exec(text)!;
    return { imports: match[1]!, state: match[2]!, body: match[3]! };
  });
  const state = parts.map(part => part.state.trim()).filter(Boolean).map(line => `  ${line}\n`).join('');
  if (parentText) {
    const parent = /^([\s\S]*?)export function Example\(\) \{\n([\s\S]*?) {2}return \(\n([\s\S]*?)\n {2}\);\n\}/.exec(parentText)!;
    const parentState = parent[2]!.trim() ? `  ${parent[2]!.trim()}\n` : '';
    const wrapped = wrapTag(parent[3]!, parts.map(part => at(part.body, 6)).join('\n'), 4);
    return `${scriptOf([parent[1]!, ...parts.map(part => part.imports)])}\n\nexport function Example() {\n${parentState}${state}  return (\n${wrapped}\n  );\n}\n`;
  }
  return `${scriptOf(parts.map(part => part.imports))}\n\nexport function Example() {\n${state}  return (\n    <>\n${parts.map(part => at(part.body, 6)).join('\n')}\n    </>\n  );\n}\n`;
}

function vue(pieces: { label: string; text: string }[], parentText?: string): string {
  const parts = renameState(pieces).map(({ text }) => ({ script: /<script[^>]*>([\s\S]*?)<\/script>/.exec(text)![1]!, body: /<template>\n([\s\S]*)\n<\/template>/.exec(text)![1]! }));
  if (parentText) {
    const parentScript = /<script[^>]*>([\s\S]*?)<\/script>/.exec(parentText)![1]!;
    const parentBody = /<template>\n([\s\S]*)\n<\/template>/.exec(parentText)![1]!;
    const wrapped = wrapTag(parentBody, parts.map(part => at(part.body, 4)).join('\n'), 2);
    return `<script setup lang="ts">\n${scriptOf([parentScript, ...parts.map(part => part.script)])}\n</script>\n\n<template>\n${wrapped}\n</template>\n`;
  }
  return `<script setup lang="ts">\n${scriptOf(parts.map(part => part.script))}\n</script>\n\n<template>\n${parts.map(part => at(part.body, 2)).join('\n')}\n</template>\n`;
}

function svelte(pieces: { label: string; text: string }[], parentText?: string): string {
  const parts = renameState(pieces).map(({ text }) => { const match = /<script[^>]*>([\s\S]*?)<\/script>\n+([\s\S]*)$/.exec(text)!; return { script: match[1]!, body: match[2]! }; });
  if (parentText) {
    const parent = /<script[^>]*>([\s\S]*?)<\/script>\n+([\s\S]*)$/.exec(parentText)!;
    const wrapped = wrapTag(parent[2]!, parts.map(part => at(part.body, 2)).join('\n'), 0);
    return `<script lang="ts">\n${at(scriptOf([parent[1]!, ...parts.map(part => part.script)]), 2)}\n</script>\n\n${wrapped}\n`;
  }
  return `<script lang="ts">\n${at(scriptOf(parts.map(part => part.script)), 2)}\n</script>\n\n${parts.map(part => at(part.body, 0)).join('\n')}\n`;
}

function html(pieces: { label: string; text: string }[], parentText?: string): string {
  const parts = pieces.map(({ text }) => {
    const script = /\n*<script type="module">\n([\s\S]*?)<\/script>\n?/.exec(text);
    const body = script ? text.slice(0, script.index) : text;
    const query = script && /const (\w+) = document\.querySelector\('([^']+)'\);/.exec(script[1]!);
    return { body: body.trim(), name: query?.[1], tag: query?.[2], statements: query ? script![1]!.split('\n').map(line => line.trim()).filter(line => line.startsWith(`${query[1]}.`)).map(line => line.slice(query[1]!.length)) : [] };
  });
  const markup = parentText
    ? wrapTag(parentText.replace(/\n*<script type="module">[\s\S]*?<\/script>\n?/, ''), parts.map(part => at(part.body, 2)).join('\n'), 0)
    : parts.map(part => part.body).join('\n');
  const tag = parts.find(part => part.tag)?.tag;
  if (!tag) return `${markup}\n`;
  // The icons its script sets, imported once.
  const lines = pieces.flatMap(({ text }) => text.split('\n').map(line => line.trim()));
  const icons = unique(lines.filter(line => /^import \w+ from '.*\?raw';(?: \/\/ .*)?$/.test(line)));
  const imports = icons.length ? `${icons.map(line => `  ${line}\n`).join('')}\n` : '';
  const variable = parts.find(part => part.name)!.name!;
  const same = parts.every(part => part.statements.join() === parts[0]!.statements.join());
  const script = same
    ? `  for (const ${variable} of document.querySelectorAll('${tag}')) {\n${parts[0]!.statements.map(line => `    ${variable}${line}\n`).join('')}  }\n`
    : `  const ${variable}s = document.querySelectorAll('${tag}');\n${parts.flatMap((part, index) => part.statements.map(line => `  ${variable}s[${index}]${line}\n`)).join('')}`;
  return `${markup}\n\n<script type="module">\n${imports}${script}</script>\n`;
}

function vanilla(pieces: { label: string; text: string }[], parent?: { text: string; childrenKey: string }): string {
  const imports: string[] = [], bodies: string[] = [], names: string[] = [];
  for (const { label, text } of pieces) {
    const lines = text.split('\n');
    imports.push(...lines.filter(line => line.startsWith('import ')));
    const body = lines.filter(line => !line.startsWith('import ')).join('\n').trim();
    const variable = /^const (\w+) = create/m.exec(body)![1]!;
    const short = camel(label);
    const name = parent && !RESERVED.has(short) && !names.includes(short) ? short : `${short}${capital(variable)}`;
    names.push(name);
    bodies.push(body.replace(new RegExp(`\\n?document\\.body\\.append\\(${variable}\\.element\\);`), '').replace(new RegExp(`\\b${variable}\\b(?=\\.| =)`, 'g'), name).trim());
  }
  if (parent) {
    const pLines = parent.text.split('\n');
    imports.push(...pLines.filter(line => line.startsWith('import ')));
    const pBody = pLines.filter(line => !line.startsWith('import ')).join('\n').trim();
    const pVar = /^const (\w+) = create/m.exec(pBody)![1]!;
    const entry = `${parent.childrenKey}: [${names.join(', ')}]`;
    let call = pBody.replace(new RegExp(`\\n?document\\.body\\.append\\(${pVar}\\.element\\);`), '').trim();
    const singleLine = /^(const \w+ = \w+\()\{ ([^\n]+) \}(\);)$/.exec(call);
    const multiLine = /^(const \w+ = \w+\(\{\n[\s\S]*?)\n(\}\);)$/.exec(call);
    const emptyCall = /^(const \w+ = \w+\()(\);)$/.exec(call);
    if (singleLine) {
      const inline = `${singleLine[1]}{ ${singleLine[2]}, ${entry} }${singleLine[3]}`;
      call = inline.length <= 72 ? inline : `${singleLine[1]}{\n  ${singleLine[2]!.split(', ').join(',\n  ')},\n  ${entry},\n}${singleLine[3]}`;
    } else if (multiLine) {
      call = `${multiLine[1]}\n  ${entry},\n${multiLine[2]}`;
    } else if (emptyCall) {
      call = `${emptyCall[1]}{ ${entry} }${emptyCall[2]}`;
    } else {
      throw new Error(`codeSet: cannot inject ${parent.childrenKey} into parent factory call: ${call}`);
    }
    return `${mergeImports(unique(imports)).join('\n')}\n\n${bodies.join('\n')}\n${call}\ndocument.body.append(${pVar}.element);\n`;
  }
  return `${mergeImports(unique(imports)).join('\n')}\n\n${bodies.join('\n')}\ndocument.body.append(${names.map(name => `${name}.element`).join(', ')});\n`;
}

/** The pieces' code as one, per framework; a framework one of them lacks is left out. */
export function codeSet(pieces: readonly CodePiece[], parent?: CodeParent): Partial<Record<Framework, string>> {
  const write: Partial<Record<Framework, (pieces: { label: string; text: string }[], parentText?: string) => string>> = {
    vanilla: (items, parentText) => vanilla(items, parentText && parent ? { text: parentText, childrenKey: parent.childrenKey } : undefined),
    html,
    react: jsx,
    solid: jsx,
    vue,
    svelte,
  };
  return Object.fromEntries((Object.keys(write) as Framework[])
    .filter(id => pieces.every(piece => piece.code[id]) && (!parent || parent.code[id]))
    .map(id => [id, !parent && pieces.length === 1
      ? pieces[0]!.code[id]!
      : write[id]!(pieces.map(piece => ({ label: piece.label, text: piece.code[id]! })), parent?.code[id])]));
}
