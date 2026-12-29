// A scene's rules, for components made by their factories: there is no `m-card` and no `::part()` to name, but the classes
// material gives what it makes. A part's name is its class's own word (`mtrl-card__header` is the part `header`), so one
// leads to the other. What stood in a slot is named by a class.
import { RECIPES } from './recipes';

/** An element that stands for nothing of its own (`display: contents`): its place on the page is its factory's to give. */
const BOXLESS = /\bm-(bottom-sheet|side-sheet|dialog|menu|tooltip|snackbar)(?![\w-])/;
/** A selector whose last word is a component itself. */
const ROOT = /(^|[\s>+~])m-[\w-]+$/;
export const rootOf = (tag: string) => RECIPES[tag]?.root ?? `mtrl-${tag.slice(2)}`;

/** A card makes its photo from its address, so a rule for one names the card's own; for either, both. */
const PHOTO = '.mtrl-card__media-img';
const eitherPhoto = (selector: string) => /(^|[\s>+~])\[slot="media"\]/.test(selector) ? [selector, selector.replace('[slot="media"]', PHOTO)] : [selector];

/** A selector's elements and parts as classes. */
export const selectorOf = (selector: string): string => selector
  .replace(/\b(m-[\w-]+)::part\(([\w-]+)\)/g, (_, tag: string, part: string) => `m-${part}` === tag ? `.${rootOf(tag)}` : `.${rootOf(tag)} .${rootOf(tag)}__${part}`)
  .replace(/(^|[\s>+~(,])(m-[a-z][\w-]*)/g, (_, before: string, tag: string) => `${before}.${rootOf(tag)}`)
  .replace('img[slot="media"]', PHOTO)
  .replace(/([a-z][\w-]*)?\[slot="([\w-]+)"\]/g, (_, tag: string | undefined, slot: string) => `${tag ?? ''}.${slot}`);

/** The rules with their selectors as classes; `kept` says whether the scene has what a selector names. */
export function factoryRules(css: string, kept: (selector: string) => boolean): string {
  const out: string[] = [];
  for (const block of css.match(/^( *)[^\s{}][^{}]*\{\n(?:\1 {2}[^\n{}]*\n)*\1\}|^ *[^\n]*[{}][^\n]*$/gm) ?? []) {
    const rule = /^( *)([^@][^{]*) \{\n([\s\S]*)\n *\}$/.exec(block);
    if (!rule) { out.push(block); continue; }
    const [, indent, head, body] = rule as unknown as [string, string, string, string];
    const all = head.split(/,\n */), parts = all.flatMap(eitherPhoto).map(selectorOf).filter(kept);
    // A custom element is inline until a rule says otherwise; what a factory makes has its own display.
    const lines = body.split('\n').filter(line => !(all.every(part => BOXLESS.test(part)) && /^ *position:/.test(line)) && !(all.every(part => ROOT.test(part)) && /^ *display: (block|contents)/.test(line)));
    if (parts.length && lines.length) out.push(`${indent}${parts.join(`,\n${indent}`)} {\n${lines.join('\n')}\n${indent}}`);
  }
  // An at-rule whose rules have all gone goes too.
  let text = out.join('\n');
  for (let before = ''; before !== text;) { before = text; text = text.replace(/^ *@[^\n{]*\{\n *\}\n?/gm, ''); }
  return text.trimEnd();
}
