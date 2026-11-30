// A component's Accessibility page, from data/accessibility/<slug>.json: what material does, as measured.
// scripts/check-accessibility.ts presses its keys, reads its tree and measures its targets, so the page cannot say
// what the component does not do. The page is Markdown (the tab, its .md twin and llms-full.txt), its figures placed
// where the Markdown has their comment (accessibility-figures.ts).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PlaygroundValueSpec } from '../client/components/playground/schema';

export interface AccessibilityCheck { from: string; press: string[]; focus?: string; event?: string }
export interface AccessibilityFigure { name: string; dir?: 'ltr' | 'rtl'; set: Record<string, unknown> }
export interface AccessibilitySpec {
  component: string;
  /** The component the page's checks and figures use: its options, as a playground's value. */
  figure: PlaygroundValueSpec;
  /** The parts the checks name, by role and accessible name. */
  parts: Record<string, { role: string; name: string }>;
  keyboard: { text: string; rows: { on: string; keys: string[]; does: string; checks: AccessibilityCheck[] }[] };
  focus?: { text: string; ring: { width: string; offset: string }; figures: AccessibilityFigure[] };
  readers: { text: string; rows: { part: string; role: string; name: string; state: string }[]; root: string; closed: string; open?: string };
  targets?: { text: string; least: number; figures: AccessibilityFigure[] };
  display: { contrast?: { least: number; variants: string[] }; points: string[] };
  app: { text: string; example: string; points: string[] };
  issues?: string[];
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
    '### Keyboard', keyboard.text, '<!-- figure: keyboard -->',
    table(['On', 'Keys', 'What it does'], keyboard.rows.map(({ on, keys, does }) => [on, keys.map(key => `\`${key}\``).join(' '), does])),
    ...focus ? ['### Focus', focus.text, '<!-- figure: focus -->'] : [],
    '### Screen readers', readers.text,
    table(['Part', 'Role', 'Name', 'State'], readers.rows.map(({ part, role, name, state }) => [part, `\`${role}\``, name, state])),
    ...targets ? ['### Touch targets', targets.text, '<!-- figure: targets -->'] : [],
    '### Display', bullets(display.points),
    '### Your part', app.text, `\`\`\`example\n${app.example}\n\`\`\``, bullets(app.points),
    ...issues?.length ? ['### Known gaps', bullets(issues)] : [],
  ].join('\n\n');
}

/** A document with its Accessibility section written from the component's data, where it has some. */
export const withAccessibility = (slug: string, source: string): string =>
  source.replace('<!-- accessibility -->', () => accessibilityMarkdown(slug));
/** Figures are the page's: the Markdown twins go without. */
export const withoutFigures = (source: string): string => source.replace(/<!-- figure: \w+ -->\n*/g, '');
