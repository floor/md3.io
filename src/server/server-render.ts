// A playground's figure with its components drawn on the server (declarative shadow DOM), so the page shows them
// before any script (the owner, 2026-11-29: no glitch on load). material's renderElement renders one element and
// the elements inside it, so each outermost one is given to it, as written by this server.
import { renderElement } from 'material/ssr';
import { renderStyles } from './playground-panel';

/** Those whose server rendering is their first state as it is (an overlay, or one it cannot render, is left out). */
export const RENDERED = new Set(['m-button', 'm-icon-button', 'm-button-group', 'm-split-button', 'm-fab', 'm-extended-fab', 'm-card', 'm-list', 'm-slider', 'm-divider', 'm-checkbox', 'm-switch', 'm-radios', 'm-chips', 'm-badge', 'm-navigation-bar', 'm-navigation-rail', 'm-drawer', 'm-navigation-drawer', 'm-toolbar',
  // Tried on 2026-12-04 (the owner: every playground drawn before its script), each checked on its Overview: no figure
  // changes size on upgrade.
  'm-text-field', 'm-select', 'm-search', 'm-tabs', 'm-app-bar', 'm-bottom-sheet', 'm-side-sheet', 'm-progress', 'm-loading-indicator',
  // material 3.17.1 draws these on the server too (2026-12-05), each checked the same way on its Overview.
  'm-segmented-button', 'm-fab-menu', 'm-carousel',
  // material 3.20 draws scroll fields on the server with matching pitch (floor/material#1815, 2026-12-16),
  // checked on Overview, Develop and Accessibility.
  'm-scroll-field',
  // material 3.22 draws connected text-field groups on the server with inner corner custom properties.
  'm-text-field-group',
  // A date picker's field (2026-12-27); a calendar open in the page shows with the script, until material draws it open.
  'm-datepicker']);

/** Renderable tags intentionally skipped by serverRender(), with the reason each waits or renders elsewhere. */
export const NOT_DRAWN: Readonly<Record<string, string>> = {
  'm-dialog': 'Modal overlay opened on demand; figures wait for client upgrade.',
  'm-menu': 'Anchored popover overlay opened on demand; figures wait for client upgrade.',
  'm-scaffold': 'Drawn directly by material/components/scaffold/server (renderScaffold) rather than renderElement.',
  'm-snackbar': 'Transient overlay shown on demand; figures wait for client upgrade.',
  'm-timepicker': 'Its dialog is an overlay opened on demand; one in the page (inline) is drawn (INLINE).',
  'm-tooltip': 'Hover/focus overlay anchored to a trigger; figures wait for client upgrade.',
};
/** An overlay's element that stands in the page with `inline` has a first state to draw. */
const INLINE = (tag: string, attributes: string) => tag === 'm-timepicker' && /\sinline(?=[\s=]|$)/.test(attributes);
const refused = new Set<string>();

const unescape = (text: string) => text.replace(/&(lt|gt|quot|#39|#x27|amp);/g, (_, name: string) => ({ lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'", amp: '&' })[name]!);
const attributesOf = (source: string): Record<string, string | true> => Object.fromEntries([...source.matchAll(/([^\s=">]+)(?:="([^"]*)")?/g)].map(([, name, value]) => [name!, value === undefined ? true : unescape(value)]));

/** Where the element opened before `from` closes: its content's end, and the closing tag's. */
function closeOf(markup: string, tag: string, from: number): [number, number] | null {
  const tags = new RegExp(`<(/?)${tag}(?=[\\s>])[^>]*>`, 'g');
  tags.lastIndex = from;
  let depth = 1;
  for (let match = tags.exec(markup); match; match = tags.exec(markup)) {
    depth += match[1] ? -1 : 1;
    if (!depth) return [match.index, match.index + match[0].length];
  }
  return null;
}

/** The markup with its outermost renderable components drawn. One material refuses stays as it is (once, with a warning).
 *  `data-playground-open`: open with the page, and inert until its script has taken it over, so it takes no focus.
 *  `also`: tags a page draws besides (the specs cards' determinate m-progress: its frame now, its canvas bar with the script). */
export function serverRender(markup: string, also: readonly string[] = []): string {
  const drawn = (tag: string) => RENDERED.has(tag) || also.includes(tag);
  const open = /<(m-[a-z-]+)((?:\s+[^\s=">]+(?:="[^"]*")?)*)\s*>/g;
  let out = '', at = 0;
  for (let match = open.exec(markup); match; match = open.exec(markup)) {
    const [whole, tag, attributes] = match as unknown as [string, string, string];
    // A state no attribute carries would be drawn wrong: its figure waits for the script. A checkbox's mixed state has
    // been markup since material 3.17.1 (`indeterminate`); the page marks it data-indeterminate for its own script.
    const mixed = tag === 'm-checkbox' && attributes.includes(' data-indeterminate');
    if (!(drawn(tag) || INLINE(tag, attributes)) || (attributes.includes(' data-indeterminate') && !mixed)) continue;
    const start = match.index + whole.length, close = closeOf(markup, tag, start);
    if (!close) continue;
    const inner = markup.slice(start, close[0]);
    if (inner.startsWith('<template shadowrootmode')) {
      out += markup.slice(at, close[1]);
      at = open.lastIndex = close[1];
      continue;
    }
    // material draws the elements inside too: one whose drawing is not its first state waits for the script, with
    // what holds it.
    const inside = [...inner.matchAll(/<(m-[a-z-]+)/g)].map(([, name]) => name!);
    if (inside.some(name => !drawn(name) && !/-(item|option|suggestion)$|^m-(radio|chip|tab|segment)$/.test(name))) continue;
    try {
      const element = renderElement(tag, { ...attributesOf(attributes), ...(mixed ? { indeterminate: true } : {}), ...(attributes.includes(' data-playground-open') ? { open: true, inert: true } : {}) }, inner, renderStyles);
      out += markup.slice(at, match.index) + element;
      at = open.lastIndex = close[1];
    } catch (error) {
      if (!refused.has(tag)) { refused.add(tag); console.warn(`Not drawn on the server: ${(error as Error).message}`); }
    }
  }
  return out + markup.slice(at);
}
