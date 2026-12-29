// A scene's rules, for components made by their factories: there is no `m-card` and no `::part()` to name, but the classes
// material gives what it makes. A part's name is its class's own word (`mtrl-card__header` is the part `header`), so one
// leads to the other. What stood in a slot is named by a class.
import { RECIPES } from './recipes';

/** An element that stands for nothing of its own (`display: contents`): its place on the page is its factory's to give. */
const BOXLESS = /\bm-(bottom-sheet|side-sheet|dialog|menu|tooltip|snackbar)(?![\w-])/;
/** A selector whose last word is a component itself. */
const ROOT = /(^|[\s>+~])(m-[\w-]+|:is\(m-[\w-]+(, m-[\w-]+)*\))$/;
export const rootOf = (tag: string) => RECIPES[tag]?.root ?? `mtrl-${tag.slice(2)}`;

/** A card makes its photo from its address, so a rule for one names the card's own; for either, both. */
const PHOTO = '.mtrl-card__media-img';
const eitherPhoto = (selector: string) => /(^|[\s>+~])\[slot="media"\]/.test(selector) ? [selector, selector.replace('[slot="media"]', PHOTO)] : [selector];

/** What an attribute says of a component is a class of its root's: `m-side-sheet[open]` is `mtrl-side-sheet--open`. */
const stateOf = (tag: string, name: string, value: string | undefined): string | undefined =>
  name === 'open' ? `.${rootOf(tag)}--${tag === 'm-search' ? 'view' : name}`
    : value && /^(variant|position|sizing|orientation|view-mode)$/.test(name) ? `.${rootOf(tag)}--${value}` : undefined;
const withStates = (selector: string) => selector
  .replace('m-list:not([variant])', 'm-list.mtrl-list--standard').replace('m-list[variant]', 'm-list:not(.mtrl-list--standard)')
  .replace(/(m-[a-z][\w-]*)((?:\[[^\]]+\]|:not\(\[[^\]]+\]\))+)/g, (_, tag: string, states: string) =>
    tag + states.replace(/\[([\w-]+)(?:="([^"]*)")?\]/g, (whole, name: string, value?: string) => stateOf(tag, name, value) ?? whole));

/** A selector's elements and parts as classes. */
export const selectorOf = (selector: string): string => withStates(selector)
  // What stands in a component stands deeper in what its factory makes.
  .replace(/(m-(?!button-group|segmented-button)[a-z][\w-]*(?:\[[^\]]+\]|\.[\w-]+)*) > /g, '$1 ')
  .replace(/\b(m-[\w-]+)((?:\[[^\]]+\]|\.[\w-]+)*)::part\(([\w-]+)\)/g, (_, tag: string, own: string, part: string) => `.${rootOf(tag)}${own}${`mtrl-${part}` === rootOf(tag) ? '' : ` .${rootOf(tag)}__${part}`}`)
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
    const group = all.every(part => /(^|[\s>+~])m-button-group$/.test(part));
    // A custom element is inline until a rule says otherwise; what a factory makes has its own display. Buttons of one
    // width share what the element fills, which is said of the group itself here.
    const lines = body.split('\n').filter(line => !(all.every(part => BOXLESS.test(part)) && /^ *position:/.test(line)) && !(all.every(part => ROOT.test(part)) && (group ? /^ *display: (?!none)/ : /^ *display: (block|contents)/).test(line)));
    if (group && /^ *display: (block|flex|grid);/m.test(body) && !/^ *width:/m.test(body)) lines.push(`${indent}  width: 100%;`);
    // A list's root is as wide as what holds it, whatever its margins; the element is as wide as they leave.
    if (all.every(part => /(^|[\s>+~])m-list(\[[^\]]+\])?$/.test(part)) && lines.some(line => /^ *margin(-inline)?:/.test(line)) && !lines.some(line => /^ *width:/.test(line))) lines.push(`${indent}  width: auto;`);
    if (parts.length && lines.length) out.push(`${indent}${parts.join(`,\n${indent}`)} {\n${lines.join('\n')}\n${indent}}`);
  }
  // An at-rule whose rules have all gone goes too.
  let text = out.join('\n');
  for (let before = ''; before !== text;) { before = text; text = text.replace(/^ *@[^\n{]*\{\n *\}\n?/gm, ''); }
  return text.trimEnd();
}
