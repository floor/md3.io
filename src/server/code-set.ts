// Several values' code as one example (a playground's set: a property's values on one stage). Each value's code
// comes from the generator (example-block.ts); this joins them: the imports once, the elements in order.
import type { Framework } from '../shared/frameworks';

export interface CodePiece {
  /** The value's id, which names its variable: `filled` is `filledButton`. */
  label: string;
  code: Partial<Record<Framework, string>>;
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

/** A script's top: its package imports, then its icons under their credit, then its state. */
function scriptOf(texts: string[]): string {
  const lines = texts.flatMap(text => text.split('\n').map(line => line.trim()).filter(Boolean));
  const imports = mergeImports(lines.filter(line => line.startsWith('import ') && !line.includes('?raw')));
  const icons = unique(lines.filter(line => line.startsWith('import ') && line.includes('?raw')));
  const credit = lines.find(line => line.startsWith('// Material Symbols'));
  const rest = unique(lines.filter(line => !line.startsWith('import ') && line !== credit));
  return [imports.join('\n'), icons.length ? [credit, ...icons].filter(Boolean).join('\n') : '', rest.join('\n')].filter(Boolean).join('\n\n');
}

function jsx(pieces: { label: string; text: string }[]): string {
  const parts = renameState(pieces).map(({ text }) => {
    const match = /^([\s\S]*?)export function Example\(\) \{\n([\s\S]*?) {2}return \(\n([\s\S]*?)\n {2}\);\n\}/.exec(text)!;
    return { imports: match[1]!, state: match[2]!, body: match[3]! };
  });
  const state = parts.map(part => part.state.trim()).filter(Boolean).map(line => `  ${line}\n`).join('');
  return `${scriptOf(parts.map(part => part.imports))}\n\nexport function Example() {\n${state}  return (\n    <>\n${parts.map(part => at(part.body, 6)).join('\n')}\n    </>\n  );\n}\n`;
}

function vue(pieces: { label: string; text: string }[]): string {
  const parts = renameState(pieces).map(({ text }) => ({ script: /<script[^>]*>([\s\S]*?)<\/script>/.exec(text)![1]!, body: /<template>\n([\s\S]*)\n<\/template>/.exec(text)![1]! }));
  return `<script setup lang="ts">\n${scriptOf(parts.map(part => part.script))}\n</script>\n\n<template>\n${parts.map(part => at(part.body, 2)).join('\n')}\n</template>\n`;
}

function svelte(pieces: { label: string; text: string }[]): string {
  const parts = renameState(pieces).map(({ text }) => { const match = /<script[^>]*>([\s\S]*?)<\/script>\n+([\s\S]*)$/.exec(text)!; return { script: match[1]!, body: match[2]! }; });
  return `<script lang="ts">\n${at(scriptOf(parts.map(part => part.script)), 2)}\n</script>\n\n${parts.map(part => at(part.body, 0)).join('\n')}\n`;
}

function html(pieces: { label: string; text: string }[]): string {
  const parts = pieces.map(({ text }) => {
    const script = /\n*<script type="module">\n([\s\S]*?)<\/script>\n?/.exec(text);
    const body = script ? text.slice(0, script.index) : text;
    const query = script && /const (\w+) = document\.querySelector\('([^']+)'\);/.exec(script[1]!);
    return { body: body.trim(), name: query?.[1], tag: query?.[2], statements: query ? script![1]!.split('\n').map(line => line.trim()).filter(line => line.startsWith(`${query[1]}.`)).map(line => line.slice(query[1]!.length)) : [] };
  });
  const markup = parts.map(part => part.body).join('\n');
  const tag = parts.find(part => part.tag)?.tag;
  if (!tag) return `${markup}\n`;
  // The icons its script sets, imported once, under their credit.
  const lines = pieces.flatMap(({ text }) => text.split('\n').map(line => line.trim()));
  const icons = unique(lines.filter(line => /^import \w+ from '.*\?raw';$/.test(line)));
  const credit = lines.find(line => line.startsWith('// Material Symbols'));
  const imports = icons.length ? `${[credit, ...icons].filter(Boolean).map(line => `  ${line}\n`).join('')}\n` : '';
  const variable = parts.find(part => part.name)!.name!;
  const same = parts.every(part => part.statements.join() === parts[0]!.statements.join());
  const script = same
    ? `  for (const ${variable} of document.querySelectorAll('${tag}')) {\n${parts[0]!.statements.map(line => `    ${variable}${line}\n`).join('')}  }\n`
    : `  const ${variable}s = document.querySelectorAll('${tag}');\n${parts.flatMap((part, index) => part.statements.map(line => `  ${variable}s[${index}]${line}\n`)).join('')}`;
  return `${markup}\n\n<script type="module">\n${imports}${script}</script>\n`;
}

function vanilla(pieces: { label: string; text: string }[]): string {
  const imports: string[] = [], bodies: string[] = [], names: string[] = [];
  for (const { label, text } of pieces) {
    const lines = text.split('\n');
    imports.push(...lines.filter(line => line.startsWith('import ')));
    const body = lines.filter(line => !line.startsWith('import ') && !line.startsWith('// Material Symbols')).join('\n').trim();
    const variable = /^const (\w+) = create/m.exec(body)![1]!;
    const name = `${camel(label)}${capital(variable)}`;
    names.push(name);
    bodies.push(body.replace(new RegExp(`\\n?document\\.body\\.append\\(${variable}\\.element\\);`), '').replace(new RegExp(`\\b${variable}\\b(?=\\.| =)`, 'g'), name).trim());
  }
  return `${mergeImports(unique(imports)).join('\n')}\n\n${bodies.join('\n')}\ndocument.body.append(${names.map(name => `${name}.element`).join(', ')});\n`;
}

/** The pieces' code as one, per framework; a framework one of them lacks is left out. */
export function codeSet(pieces: readonly CodePiece[]): Partial<Record<Framework, string>> {
  const write: Partial<Record<Framework, (pieces: { label: string; text: string }[]) => string>> = { vanilla, html, react: jsx, solid: jsx, vue, svelte };
  return Object.fromEntries((Object.keys(write) as Framework[])
    .filter(id => pieces.every(piece => piece.code[id]))
    .map(id => [id, pieces.length === 1 ? pieces[0]!.code[id]! : write[id]!(pieces.map(piece => ({ label: piece.label, text: piece.code[id]! })))]));
}
