// Icons in the playground's code: each Material Symbol is imported from its SVG file
// (`import editIcon from './icons/edit.svg?raw'`), once however often it is used; an SVG
// that is not one of ours stays a named constant. The credits page credits the symbols.
import { symbolFile } from './icons';

const camel = (name: string): string => name.replace(/[-_]([a-z])/g, (_, c: string) => c.toUpperCase());

export interface IconNamer {
  /** The constant for this SVG; `fallback` names it when it is not a known symbol; `drawing`, one of ours, is its file (`rome-map`). */
  name: (svg: string, fallback: string, drawing?: string) => string;
  /** The icon imports, as `import` lines; empty without symbols. */
  imports: (indent?: string) => string;
  /** Constants for SVGs that are not symbols; empty without them. */
  declarations: (indent?: string) => string;
}

export const isMarkup = (value: unknown): value is string => typeof value === 'string' && value.trimStart().startsWith('<svg');

export function createIconNamer(): IconNamer {
  const bySvg = new Map<string, string>();
  const imported = new Map<string, string>();
  const constants = new Map<string, string>();
  const used = new Set<string>();
  const unique = (base: string, end = '-icon'): string => {
    // The suffix is appended, not hyphenated: a hyphen before a digit survives
    // `camel` and is not a valid identifier (`contentIcon-2`).
    const stem = camel(`${base}${end}`);
    let name = stem;
    for (let n = 2; used.has(name); n++) name = `${stem}${n}`;
    used.add(name);
    return name;
  };
  return {
    name(svg, fallback, drawing) {
      const known = bySvg.get(svg);
      if (known) return known;
      const file = drawing ? undefined : symbolFile(svg);
      const name = drawing ? unique(drawing, '') : unique(file ?? fallback);
      if (drawing) imported.set(name, `./${drawing}.svg?raw'; // https://md3.io/assets/playground/${drawing}.svg`);
      else if (file) imported.set(name, `./icons/${file}.svg?raw';`);
      else constants.set(name, svg);
      bySvg.set(svg, name);
      return name;
    },
    imports(indent = '') {
      if (!imported.size) return '';
      return [...imported].map(([name, file]) => `${indent}import ${name} from '${file}\n`).join('');
    },
    declarations(indent = '') {
      return [...constants].map(([name, svg]) => `${indent}const ${name} = ${JSON.stringify(svg)};\n`).join('');
    },
  };
}

/**
 * Names the icons of generated vanilla code: every `key: "<svg…>"` becomes
 * `key: editIcon`, declared after the theme lines (or the imports). `extra` are
 * SVGs a generated handler names itself (`visibilityOffIcon`), which the code
 * cannot show as literals: they are imported like the rest.
 */
export function nameIcons(code: string, extra: readonly string[] = []): string {
  const icons = createIconNamer();
  for (const svg of extra) icons.name(svg, 'icon');
  let named = code.replace(/^(\s*)(\w+): ("<svg(?:[^"\\]|\\.)*")/gm, (_, indent: string, key: string, literal: string) =>
    `${indent}${key}: ${icons.name(JSON.parse(literal) as string, key)}`)
    // The generated vanilla code's literals are single-quoted, in a line or within one.
    .replace(/(\w+): '(<svg[^'\\]*)'/g, (_, key: string, svg: string) => `${key}: ${icons.name(svg, key)}`);
  const imports = icons.imports();
  const declarations = icons.declarations();
  if (!imports && !declarations) return code;
  if (declarations) {
    const anchor = /^document\.documentElement\.dataset\.themeMode = .*\n\n/m.exec(named) ?? /\n\n/.exec(named);
    const at = anchor ? anchor.index + anchor[0].length : 0;
    named = `${named.slice(0, at)}${declarations}\n${named.slice(at)}`;
  }
  if (imports) {
    // After the last top-level import line.
    const lines = named.split('\n');
    let last = -1;
    lines.forEach((line, i) => { if (line.startsWith('import ')) last = i; });
    lines.splice(last + 1, 0, '', imports.replace(/\n$/, ''));
    named = lines.join('\n');
  }
  return named;
}
