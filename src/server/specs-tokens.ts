// A component's M3 tokens, in the shape of m3.material.io's token tables (the owner, 2026-12-06): a menu of token sets,
// each set's tokens in folders by state, each value drawn (a colour's swatch, a shape's corner, an elevation's tile, a
// type style's "Aa"), with material's, Compose Material 3's and Flutter's values beside M3's.
//
// Local only, behind a flag, until the re-keyed data lands in material: the dev server alone (MD3_LIVE_RELOAD_PORT)
// reads it, and only when a .specs-tokens file at the root names the folder of the conformance export.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { symbols } from '../shared/icons';

export interface Implementation { value: unknown; status: string; method?: string }
export interface Token {
  key: string; components: string[]; set: string; stateGroup: string; toggle: string; kind: string; value: unknown;
  read: string; page?: string; colour?: { role: string; light: string; dark: string }; shape?: { corner: string };
  resolved?: unknown; order?: number;
  implementations: Record<string, Implementation>;
}
interface Export { schema: number; source?: string; family?: string; tokens: Token[] }

const root = resolve(import.meta.dir, '../..');
const dev = typeof process !== 'undefined' && !!process.env?.MD3_LIVE_RELOAD_PORT;

/** The export folder the flag names, or null: no flag, not the dev server, or no such folder. */
const folder = (): string | null => {
  if (!dev) return null;
  const file = resolve(root, '.specs-tokens');
  if (!existsSync(file)) return null;
  const dir = readFileSync(file, 'utf8').trim().replace(/^~(?=\/)/, process.env.HOME ?? '~');
  return dir && existsSync(dir) ? dir : null;
};

/** Every token whose tables publish it on this component's page; null when the flag is off or none are there. */
export function componentTokens(id: string): { tokens: Token[]; read: string; source: string } | null {
  const dir = folder();
  if (!dir) return null;
  const tokens: Token[] = [];
  let source = '';
  for (const name of readdirSync(dir).filter(f => f.endsWith('.json') && !f.includes('sample'))) {
    const data = JSON.parse(readFileSync(resolve(dir, name), 'utf8')) as Export & { read?: string };
    const mine = (data.tokens ?? []).map(raw => normalise(raw, data.read)).filter(t => t.components.includes(id));
    if (mine.length) { tokens.push(...mine); source ||= data.source ?? ''; }
  }
  if (!tokens.length) return null;
  const read = tokens.map(t => t.read).sort().at(-1) ?? '';
  return { tokens, read, source };
}

// The export's later shape (schema 3): one component, the set as an object, an order, a resolved value, a corner named
// as Compose names it (CornerLarge). Both shapes read as one.
type Raw = Omit<Token, 'components' | 'set'> & { components?: string[]; component?: string; set: string | { group: string; name: string | null };
  position?: { orderInSet?: number; stateOrder?: number }; resolvedValue?: unknown };
const normalise = (raw: Raw, read = ''): Token => ({
  ...raw,
  components: raw.components ?? (raw.component ? [raw.component] : []),
  set: typeof raw.set === 'string' ? raw.set : raw.set.name ? `${raw.set.group}:${raw.set.name}` : raw.set.group,
  order: raw.order ?? raw.position?.orderInSet,
  resolved: raw.resolved ?? raw.resolvedValue ?? undefined,
  read: raw.read ?? read,
  shape: raw.shape?.corner ? { corner: raw.shape.corner.replace(/^Corner/, '').replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase() } : undefined,
});

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A token's name from its id, as M3's tables read: md.comp.button.elevated.container.color → "Button elevated container color". */
export const tokenName = (token: Token): string => {
  const words = token.key.replace(/^md\.comp\./, '').split(/[.-]/).join(' ');
  const toggle = token.toggle && token.toggle !== 'none' ? ` - toggle (${token.toggle})` : '';
  return capital(words) + toggle;
};

/** A set's label: "common" → "Common", "colour:elevated" → "Color - Elevated", "size:xsmall" → "Size - Xsmall". */
export const setLabel = (set: string): string => {
  const [group, name] = set.split(':');
  const head = group === 'colour' ? 'Color' : capital(group!);
  return name ? `${head} - ${capital(name)}` : head;
};

const STATE_ORDER = ['enabled', 'disabled', 'hovered', 'focused', 'pressed', 'dragged', 'selected'];
const SET_ORDER = (set: string) => set === 'common' ? 0 : set.startsWith('colour') ? 1 : 2;
const CORNER: Record<string, string> = { none: '0', 'extra-small': '4px', small: '8px', medium: '12px', large: '16px', 'large-increased': '20px', 'extra-large': '28px', 'extra-large-increased': '32px', 'extra-extra-large': '48px', full: '999px' };

const short = (value: unknown): string => {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value.replace(/^md\.(sys|ref)\./, '').replace(/^(color|measurement|shape|typescale|state|elevation)\./, '');
  return JSON.stringify(value);
};

/** M3's value, drawn: a swatch per scheme, a corner, a raised tile, "Aa", or the value as text. */
const visual = (token: Token): string => {
  const text = escape(short(token.resolved ?? token.value));
  if (token.kind === 'colour' && token.colour?.light && token.colour.dark) {
    const swatch = (scheme: string, hex: string) => `<span class="token-swatch token-swatch--${scheme}" style="--swatch:${escape(hex)}"><span>${escape(hex.toUpperCase())}</span></span>`;
    return `<span class="token-value token-value--colour" title="${escape(short(token.colour.role))}">${swatch('light', token.colour.light)}${swatch('dark', token.colour.dark)}</span>`;
  }
  if (token.kind === 'shape') return `<span class="token-value token-value--shape" title="${text}"><span class="token-shape" style="--corner:${CORNER[token.shape?.corner ?? ''] ?? '12px'}"></span></span>`;
  if (token.kind === 'elevation') return `<span class="token-value token-value--elevation" title="${text}"><span class="token-tile"></span></span>`;
  if (token.kind === 'typography') return `<span class="token-value token-value--type" title="${text}">Aa</span>`;
  return `<span class="token-value">${text}</span>`;
};

const IMPLEMENTATIONS = [['material', 'material'], ['compose', 'Compose Material 3'], ['flutter', 'Flutter']] as const;
const statusOf = (status: string) => status === 'match' || status === 'measured' || status === 'has-value' ? 'match'
  : status === 'differs' || status === 'has-value-different' ? 'differs' : status === 'not-applicable' ? 'not-applicable' : 'no-value';
const STATUS_LABEL: Record<string, string> = { match: 'Matches M3', differs: 'Differs from M3', 'no-value': 'No value', 'not-applicable': 'Not applicable' };

const cell = (token: Token, id: string, label: string) => {
  const impl = token.implementations?.[id] ?? { value: null, status: 'no-value' };
  const status = statusOf(impl.status);
  return `<span class="token-impl" data-col="${id}"><span class="token-impl__value">${escape(short(impl.value))}</span>`
    + `<span class="status-dot status-dot--${status === 'differs' ? 'drift' : status === 'match' ? 'match' : 'no-value'}" role="img" aria-label="${escape(`${label}: ${STATUS_LABEL[status]}`)}" title="${escape(`${label}: ${STATUS_LABEL[status]}`)}"></span></span>`;
};

/** The token table: a set menu, the folders by state, a row per token. Rendered whole; the client shows one set. */
export function tokenTable(componentName: string, tokens: Token[], m: (tag: string, attrs: Record<string, string | number | boolean | undefined>, children?: string) => string, title: string): string {
  const sets = [...new Set(tokens.map(t => t.set))].sort((a, b) => SET_ORDER(a) - SET_ORDER(b) || a.localeCompare(b));
  const options = sets.map(set => m('select-option', { value: set }, escape(`${componentName} - ${setLabel(set)} (${tokens.filter(t => t.set === set).length})`))).join('');
  const header = `<div class="matrix-header" role="search"><div class="matrix-toolbar token-toolbar"><div class="sr-only">${title}</div>${m('select', { variant: 'outlined', density: 'compact', label: 'Token set', value: sets[0], class: 'token-set' }, options)}`
    + m('search', { placeholder: 'Search tokens', 'aria-label': 'Search tokens', 'no-expand-on-focus': true, class: 'token-search' })
    + m('icon-button', { icon: symbols.unfoldMore, 'aria-label': 'Open every group', 'aria-pressed': 'false', class: 'token-unfold', 'data-icon-open': symbols.unfoldLess, 'data-icon-closed': symbols.unfoldMore }) + `</div></div>`;
  const colhead = `<div class="token-colhead" aria-hidden="true"><span>Token</span><span>Material Design 3</span>${IMPLEMENTATIONS.map(([id, label]) => `<span data-col="${id}">${label}</span>`).join('')}</div>`;
  const body = sets.map((set, index) => {
    const mine = tokens.filter(t => t.set === set);
    const groups = [...new Set(mine.map(t => t.stateGroup))].sort((a, b) => (STATE_ORDER.indexOf(a) + 99) % 99 - (STATE_ORDER.indexOf(b) + 99) % 99);
    return `<section class="token-set-body" data-set="${escape(set)}"${index ? ' hidden' : ''}>` + groups.map((group, g) => {
      const rows = mine.filter(t => t.stateGroup === group).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.key.localeCompare(b.key));
      return `<details class="token-group"${g === 0 ? ' open' : ''}><summary><span class="token-group__icon" aria-hidden="true">${symbols.folder}</span><span class="token-group__name">${escape(capital(group))}</span><span class="token-group__count">${rows.length}</span>${symbols.expandMore}</summary>`
        + `<ul class="token-rows">${rows.map(t => `<li class="token-row" data-text="${escape(`${tokenName(t)} ${t.key}`.toLowerCase())}"><span class="token-row__name">${escape(tokenName(t))}<span class="token-row__key">${escape(t.key)}</span></span>${visual(t)}${IMPLEMENTATIONS.map(([id, label]) => cell(t, id, label)).join('')}</li>`).join('')}</ul></details>`;
    }).join('') + `</section>`;
  }).join('');
  return `<div class="token-table">${header}${colhead}${body}</div>`;
}
