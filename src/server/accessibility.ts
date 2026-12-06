// A component's Accessibility page, from data/accessibility/<slug>.json: what material does, as measured.
// scripts/check-accessibility.ts presses its keys, reads its tree and measures its targets, so the page cannot say
// what the component does not do. The page is Markdown (the tab, its .md twin and llms-full.txt), its figures placed
// where the Markdown has their comment (accessibility-figures.ts).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PlaygroundValueSpec } from '../client/components/playground/schema';

/** A part's state after the keys: an attribute (`aria-checked`), a property (`value`), or its `description`, as text. */
export interface AccessibilityState { part: string; of: string; is: string }
/** Keys pressed from a part, and what is then true: the focus, an event of the component, states, a part gone.
 *  `leaves`: after the keys, the focus is no longer inside that part. */
export interface AccessibilityCheck { from: string; press: string[]; focus?: string; event?: string; states?: AccessibilityState[]; gone?: string; leaves?: string }
/** A part as assistive technology knows it; `in: "page"` for one in the top layer, `reach` for one that keys open. */
/** `hidden`: on screen, but not in the tree (a tooltip, whose words its trigger has as a description). */
export interface AccessibilityPart { role: string; name?: string; in?: 'page'; hidden?: true; reach?: { from: string; press: string[] } }
/** A value of a figure: its options over the component's, how many controls it has, and a target's least here, where it is not the page's. */
export interface AccessibilityFigure {
  name: string;
  dir?: 'ltr' | 'rtl';
  set: Record<string, unknown>;
  stops: number;
  least?: number;
  /** The control an opened overlay focuses first, if it is later in the Tab order. */
  start?: string;
  /** The parts to measure in place of the default set of Tab stops. */
  measure?: string;
  /** A diagram of an open overlay whose controls stay out of the page's keyboard order. */
  passive?: boolean;
}
export interface AccessibilitySpec {
  component: string;
  /** The element's name, where it is not `m-<component>`. */
  element?: string;
  /** The component the page shows and the checks use: its options, as a playground's value. */
  figure: PlaygroundValueSpec;
  /** The parts the checks name. */
  parts: Record<string, AccessibilityPart>;
  /** No rows for a component without keys: the text says so. */
  keyboard: { text: string; rows: { on: string; keys: string[]; does: string; checks: AccessibilityCheck[] }[] };
  /** The order of the focus, and its ring: a part's outline, or that of `on` (a selector in the part's root), or of its `pseudo`; `border` for one drawn as a border (its offset is 0px). */
  focus?: { text: string; ring?: { part: string; on?: string; pseudo?: '::before' | '::after'; border?: true; width: string; offset: string }; figures: AccessibilityFigure[] };
  /** `trees`: the browser's own, from a part, as the page loads, after reaching another part, or with attributes set on the first element. */
  readers: { text: string; rows: { part: string; role: string; name: string; state: string }[]; trees: { name: string; root: string; after?: string; attributes?: Record<string, string | null>; tree: string }[] };
  /** What can be pressed: in the figures, and `parts` the check reaches and measures in the live example. */
  targets?: { text: string; least: number; figures: AccessibilityFigure[]; parts?: string[] };
  /** `contrast`: the least a part's text has (or a `selector`'s in it), light and dark, in each variant: a `variant`, or the element's attributes (`null` takes one away). */
  display: { contrast?: { least: number; part: string; on?: string; focused?: boolean; variants?: (string | { name: string; attributes: Record<string, string | null>; part?: string; on?: string })[] }; points: string[] };
  app: { text: string; example?: string; points: string[] };
  issues?: string[];
}

/** What is wrong with a file before any browser: a name no part has, a row with nothing that checks it. */
export function accessibilityProblems(spec: AccessibilitySpec): string[] {
  const problems: string[] = [];
  const known = (name: string | undefined, at: string) => { if (name !== undefined && !spec.parts[name]) problems.push(`${at}: no part "${name}"`); };
  spec.keyboard.rows.forEach((row, index) => {
    const at = `keyboard.rows[${index}]`;
    if (row.checks.length < row.keys.length) problems.push(`${at}: ${row.keys.length} keys, ${row.checks.length} checks`);
    for (const check of row.checks) {
      known(check.from, at); known(check.focus, at); known(check.gone, at); known(check.leaves, at);
      for (const state of check.states ?? []) known(state.part, at);
      if (!check.focus && !check.event && !check.gone && !check.leaves && !check.states?.length) problems.push(`${at}: a check of nothing`);
    }
  });
  for (const [name, part] of Object.entries(spec.parts)) known(part.reach?.from, `parts.${name}`);
  if (!spec.readers.trees.length) problems.push('readers.trees: none');
  for (const tree of spec.readers.trees) { known(tree.root, 'readers.trees'); known(tree.after, 'readers.trees'); }
  for (const part of spec.targets?.parts ?? []) known(part, 'targets.parts');
  known(spec.focus?.ring?.part, 'focus.ring');
  known(spec.display.contrast?.part, 'display.contrast');
  for (const variant of spec.display.contrast?.variants ?? []) if (typeof variant !== 'string') known(variant.part, 'display.contrast.variants');
  return problems;
}

const directory = resolve(import.meta.dir, '../../data/accessibility');
const read = new Map<string, AccessibilitySpec | null>();
export function accessibilitySpec(slug: string): AccessibilitySpec | null {
  if (!read.has(slug)) {
    const file = resolve(directory, `${slug}.json`);
    read.set(slug, existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as AccessibilitySpec : null);
  }
  return read.get(slug)!;
}

const bullets = (points: string[]) => points.map(point => `- ${point}`).join('\n');
const table = (head: string[], rows: string[][]) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---|').join('')}`, ...rows.map(row => `| ${row.join(' | ')} |`)].join('\n');

/** The page's sections, in place of the document's `<!-- accessibility -->`. */
export function accessibilityMarkdown(slug: string): string {
  const spec = accessibilitySpec(slug);
  if (!spec) throw new Error(`docs/components/${slug}.md: no data/accessibility/${slug}.json`);
  const { keyboard, focus, readers, targets, display, app, issues } = spec;
  return [
    // Nothing to press: the example stands where it is described, under Screen readers.
    '### Keyboard', keyboard.text, ...keyboard.rows.length ? ['<!-- figure: keyboard -->', table(['On', 'Keys', 'What it does'], keyboard.rows.map(({ on, keys, does }) => [on, keys.map(key => `\`${key}\``).join(' '), does]))] : [],
    ...focus ? ['### Focus', focus.text, ...focus.figures.length ? ['<!-- figure: focus -->'] : []] : [],
    '### Screen readers', ...keyboard.rows.length ? [] : ['<!-- figure: keyboard -->'], readers.text,
    table(['Part', 'Role', 'Name', 'State'], readers.rows.map(({ part, role, name, state }) => [part, `\`${role}\``, name, state])),
    ...targets ? ['### Touch targets', targets.text, ...targets.figures.length ? ['<!-- figure: targets -->'] : []] : [],
    '### Display', bullets(display.points),
    '### Best practices', app.text, ...app.example ? [`\`\`\`example\n${app.example}\n\`\`\``] : [], bullets(app.points),
    ...issues?.length ? ['### Known gaps', bullets(issues)] : [],
  ].join('\n\n');
}

/** A document with its Accessibility section written from the component's data, where it has some. */
export const withAccessibility = (slug: string, source: string): string =>
  source.replace('<!-- accessibility -->', () => accessibilityMarkdown(slug));
/** Figures are the page's: the Markdown twins go without. */
export const withoutFigures = (source: string): string => source.replace(/<!-- figure: \w+ -->\n*/g, '');
