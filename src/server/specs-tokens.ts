// A component's M3 tokens, in the shape of m3.material.io's token tables (the owner, 2026-12-06): a menu of token sets,
// each set's tokens in folders by state, each value drawn (a colour's swatch, a shape's corner, an elevation's tile, a
// type style's "Aa"), with material's, Compose Material 3's and Flutter's values beside M3's.
//
// The exports come from data/specs/m3-tokens/; on the dev server (MD3_LIVE_RELOAD_PORT) a .specs-tokens file at the
// root may name another folder of them. This work lives on md3.io's next branch (next.md3.io) until it is released.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { symbols } from '../shared/icons';
import { idOf, validateHead, type LiveHead } from './specs-live';
import { readExportSummary } from './specs-export';
import { referenceProse } from './specs-references';

export interface Implementation { value: unknown; status: string; method?: string; reason?: string; issue?: string }
export interface Token {
  key: string; components: string[]; set: string; stateGroup: string; toggle: string; kind: string; value: unknown;
  read: string; page?: string; colour?: { role: string; light: string; dark: string }; shape?: { corner: string };
  resolved?: unknown; order?: number; retiredInM3?: boolean; shared?: boolean; owner?: string;
  implementations: Record<string, Implementation>;
}
/** Every M3 colour role the exports name, by key → its M3 name (surface-container-low) and baseline light hex (the fallback). */
export type Roles = Map<string, { name: string; light: string }>;
/** A colour role as a key, however it is spelled: md.sys.color.surface-container-low, SurfaceContainerLow, ColorSchemeKeyTokens.Primary. */
const roleKey = (role: string) => role.replace(/^md\.sys\.color\./, '').split('.').at(-1)!.replace(/[-_]/g, '').toLowerCase();
export interface ExportProvenance { commit?: string; materialVersion?: string | null; generatedAt?: string }
interface Export { material?: { version?: string | null }; generatedAt?: string; schema: number; activeTokens?: number; source?: string; family?: string; tokens: Token[] }

const defaultRoot = resolve(import.meta.dir, '../..');
let specsRoot = defaultRoot;
/** Override the workspace root for tests so live/export lookup never touches the real .specs-live/. */
export const setSpecsRoot = (dir?: string) => { specsRoot = dir ?? defaultRoot; };

const keptDir = () => resolve(specsRoot, 'data/specs/m3-tokens');
const liveDir = () => resolve(specsRoot, '.specs-live/current');
const isLiveEnv = (env: Record<string, string | undefined>) => Boolean(env.MD3_LIVE_RELOAD_PORT) && env.MD3IO_SPECS_LIVE === '1';

/** The export folder: live (.specs-live/current on dev with MD3IO_SPECS_LIVE=1), then .specs-tokens, then kept exports. */
const folder = (): string | null => {
  const env = typeof process !== 'undefined' ? process.env ?? {} : {};
  const live = liveDir();
  if (isLiveEnv(env) && existsSync(live)) return live;
  const file = resolve(specsRoot, '.specs-tokens');
  const named = env.MD3_LIVE_RELOAD_PORT && existsSync(file) ? readFileSync(file, 'utf8').trim().replace(/^~(?=\/)/, env.HOME ?? '~') : '';
  const kept = keptDir();
  return named && existsSync(named) ? named : existsSync(kept) ? kept : null;
};

/** The active export folder (live, .specs-tokens, or kept data/specs/m3-tokens). */
export const exportFolder = (): string | null => folder();

let cachedHead: { path: string; stamp: string; head: LiveHead } | null = null;
/** Live export metadata from head.json, only when live mode is active on the dev server. */
export function liveHead(): LiveHead | null {
  const env = typeof process !== 'undefined' ? process.env ?? {} : {};
  const live = liveDir();
  if (!isLiveEnv(env) || folder() !== live) return null;
  const headPath = resolve(live, 'head.json');
  if (!existsSync(headPath)) return null;
  try {
    const st = statSync(headPath);
    const stamp = `${st.mtimeMs}:${st.ino}:${st.size}`;
    if (cachedHead && cachedHead.path === headPath && cachedHead.stamp === stamp) return cachedHead.head;
    const head = validateHead(JSON.parse(readFileSync(headPath, 'utf8')));
    cachedHead = { path: headPath, stamp, head };
    return head;
  } catch {
    return null;
  }
}

/** The live export's unique-token totals (totals.json, 2026-12-09): each md.comp.* key once across the family files,
 *  so a token two families share counts once. Null without live mode, the file, or a complete set of counts. */
export function liveTotals(): import('./specs-live').LiveHeadCounts | null {
  if (!liveHead()) return null;
  const path = resolve(liveDir(), 'totals.json');
  if (!existsSync(path)) return null;
  try {
    const t = JSON.parse(readFileSync(path, 'utf8'))?.totals;
    const keys = ['match', 'candidate', 'differs', 'notYetMeasured', 'notMeasurable', 'notImplemented', 'measured', 'denominator'] as const;
    if (!t || keys.some(k => !Number.isInteger(t[k]) || t[k] < 0)) return null;
    return { denominator: t.denominator, measured: t.measured, match: t.match, candidate: t.candidate, differs: t.differs, notYetMeasured: t.notYetMeasured,
      notMeasurable: t.notMeasurable, notImplemented: t.notImplemented, notApplicable: Number.isInteger(t.excludedNotApplicable) ? t.excludedNotApplicable : 0,
      noValue: Number.isInteger(t.excludedNoValue) ? t.excludedNoValue : 0,
      acceptedDeviation: Number.isInteger(t.acceptedDeviation) ? t.acceptedDeviation : 0 };
  } catch {
    return null;
  }
}

/** Lightweight fingerprint of the active export folder so derived caches invalidate on a live swap. */
export function exportFingerprint(): string | null {
  const dir = folder();
  if (!dir) return null;
  const dirStat = statSync(dir);
  const entries = readdirSync(dir).filter(f => f.endsWith('.json') && !f.includes('sample')).sort().map(name => {
    const st = statSync(resolve(dir, name));
    return `${name}:${st.mtimeMs}:${st.ino}:${st.size}`;
  });
  return `${dir}|${dirStat.ino}|${entries.join(',')}`;
}

// Each export parsed once, until its file changes: a page reads them all, and together they weigh megabytes.
// `measured.material` (schema 3, optional): which material release the export measured, and when.
type Measured = { material?: { version?: string; date?: string } };
const parsed = new Map<string, { stamp: string; data: Export & { read?: string; measuredUnmappedRows?: Unmapped[]; measured?: Measured } }>();
const readExport = (path: string) => {
  const st = statSync(path);
  const stamp = `${st.mtimeMs}:${st.ino}:${st.size}`;
  const hit = parsed.get(path);
  if (hit && hit.stamp === stamp) return hit.data;
  const data = JSON.parse(readFileSync(path, 'utf8')) as Export & { read?: string; measuredUnmappedRows?: Unmapped[]; measured?: Measured };
  parsed.set(path, { stamp, data });
  return data;
};

/** Component exports take priority; a combined family still supplies every non-overlapping owner/key. */
const exportFiles = (dir: string) => readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'head.json' && f !== 'totals.json' && !f.includes('sample')).sort((a,b) =>
  Number(readExport(resolve(dir, a)).activeTokens === undefined) - Number(readExport(resolve(dir, b)).activeTokens === undefined) || a.localeCompare(b));

/** Every token whose tables publish it on this component's page; null when the flag is off or none are there. */
/** A measurement of material's with no M3 token (a behaviour, a touch target): shown on its own, never dropped. */
export interface Unmapped { row: string; property: string; materialValue: unknown; reason?: string }

// M3 has no standalone /components/select/specs page (404); it publishes Select's tokens
// on https://m3.material.io/components/text-fields/specs under the "select, filled" and
// "select, outlined" sets (md.comp.filled-select.* and md.comp.outlined-select.*, covering
// both the text field and its popup menu; see also https://m3.material.io/components/menus/guidelines).
const SELECT_TOKEN_KEY = /^md\.comp\.(filled|outlined)-select\./;

export function componentTokens(id: string): { tokens: Token[]; read: string; source: string; roles: Roles; unmapped: Unmapped[]; measured: { version: string; date: string } | null; provenance: ExportProvenance } | null {
  const dir = folder();
  if (!dir) return null;
  const tokens: Token[] = [];
  const roles: Roles = new Map();
  const seen = new Set<string>();
  const unmapped: Unmapped[] = [];
  let source = '';
  let provenance: ExportProvenance = {};
  let measured: { version: string; date: string } | null = null;
  const recordMeta = (data: ReturnType<typeof readExport>) => {
    source ||= data.source ?? '';
    if (data.generatedAt && (!provenance.generatedAt || data.generatedAt > provenance.generatedAt)) {
      provenance = { materialVersion: data.material?.version, generatedAt: data.generatedAt };
    }
    // The latest measurement among the files this page reads.
    const m = data.measured?.material;
    if (m?.date && m.version && (!measured || m.date > measured.date)) measured = { version: m.version, date: m.date };
  };
  for (const name of exportFiles(dir)) {
    const data = readExport(resolve(dir, name));
    const all = (data.tokens ?? []).map(raw => normalise(raw, data.read));
    // A file's unmapped rows belong to its one component (a row's own prefix may be another name: top-app-bar).
    const owners = new Set(all.flatMap(t => t.components));
    for (const row of data.measuredUnmappedRows ?? []) {
      if ((row.row?.split('/')[0] === id || (owners.size === 1 && owners.has(id))) && !seen.has(`row:${row.row}`)) { seen.add(`row:${row.row}`); unmapped.push(row); }
    }
    // Every M3 colour role the exports resolve, so an implementation's role draws as the same swatch.
    for (const t of all) if (t.colour?.role) roles.set(roleKey(t.colour.role), { name: t.colour.role.replace(/^md\.sys\.color\./, ''), light: t.colour.light });
    // The same token may sit in two files (buttons-family-all.json and button-groups-family.json): kept once.
    const mine = all.filter(t => t.components.includes(id) && !seen.has(t.key) && seen.add(t.key));
    if (mine.length) {
      tokens.push(...mine);
      recordMeta(data);
    }
  }
  // Select has no family file of its own: surface M3's select token sets from text-fields-family.json
  // as shared tokens owned by text-fields, keeping unique-token accounting in totals.json unchanged.
  if (!tokens.length && id === 'select') {
    for (const name of exportFiles(dir)) {
      const data = readExport(resolve(dir, name));
      const all = (data.tokens ?? []).map(raw => normalise(raw, data.read));
      const shared = all
        .filter(t => t.components.includes('text-field') && SELECT_TOKEN_KEY.test(t.key) && !seen.has(t.key) && seen.add(t.key))
        .map(t => ({ ...t, shared: true, owner: t.owner ?? 'text-fields' }));
      if (shared.length) {
        tokens.push(...shared);
        recordMeta(data);
      }
    }
  }
  if (!tokens.length) return null;
  const read = tokens.map(t => t.read).sort().at(-1) ?? '';
  const head = liveHead();
  if (head) {
    provenance = { commit: head.material.commit, materialVersion: head.material.version, generatedAt: head.generatedAt };
  } else {
    // Kept exports carry the same provenance in head.json; never skip head.json when material.version is absent.
    const path = resolve(dir, 'head.json');
    if (existsSync(path)) {
      try {
        const keptHead = validateHead(JSON.parse(readFileSync(path, 'utf8')));
        provenance = { commit: keptHead.material.commit, materialVersion: keptHead.material.version, generatedAt: keptHead.generatedAt };
      } catch { /* An invalid head never supplies provenance. */ }
    }
  }
  const summary = readExportSummary(dir);
  if (summary?.meta.commit) {
    provenance = {
      commit: summary.meta.commit,
      materialVersion: summary.meta.version !== undefined ? summary.meta.version : provenance.materialVersion,
      generatedAt: summary.meta.generatedAt ?? provenance.generatedAt,
    };
  }
  return { tokens, read, source, roles, unmapped, measured, provenance };
}

/** Every owner named by an export, including components absent from the older property matrix. */
export function tokenOwners(): string[] {
  const dir = folder();
  if (!dir) return [];
  return [...new Set(exportFiles(dir)
    .flatMap(name => readExport(resolve(dir, name)).tokens.flatMap(raw => normalise(raw).components)))].sort();
}

/** Global verification counts each M3 key once, as export_totals.py does. Component
 * tables keep their own rows through componentTokens; shared keys never inflate the headline. */
export function directoryTokens(dir: string): Token[] {
  const rows = new Map<string, { family: string; token: Token }[]>();
  for (const name of exportFiles(dir).sort()) {
    const data = readExport(resolve(dir, name));
    const family = name.replace(/-family(?:-all)?\.json$/, '');
    for (const raw of data.tokens ?? []) {
      if (!raw.key.startsWith('md.comp.')) continue;
      const token = normalise(raw, data.read);
      const group = rows.get(token.key) ?? [];
      group.push({ family, token });
      rows.set(token.key, group);
    }
  }
  const measured = new Set(['match', 'differs', 'drift-candidate']);
  return [...rows].map(([key, group]) => {
    const stem = key.split('.')[2]!;
    // Canonical family: matching stem (plural-insensitive), then alphabetical.
    const canonical = group.find(({ family }) => family === stem || family === `${stem}s` || `${family}s` === stem) ?? group[0]!;
    // A measurement on any family wins; the first measured status wins ties.
    const material = group.find(({ token }) => measured.has(token.implementations.material?.status ?? '')) ?? group[0]!;
    return { ...canonical.token, owner: canonical.family,
      implementations: { ...canonical.token.implementations, material: material.token.implementations.material ?? { value: null, status: 'no-value' } } };
  });
}

// The export's later shape (schema 3): one component, the set as an object, an order, a resolved value, a corner named
// as Compose names it (CornerLarge). Both shapes read as one.
type Raw = Omit<Token, 'components' | 'set'> & { components?: string[]; component?: string; set: string | { group: string; name: string | null };
  position?: { orderInSet?: number; stateOrder?: number }; resolvedValue?: unknown };
const normalise = (raw: Raw, read = ''): Token => ({
  ...raw,
  components: (raw.components ?? (raw.component ? [raw.component] : [])).map(idOf),
  set: typeof raw.set === 'string' ? raw.set : raw.set.name ? `${raw.set.group}:${raw.set.name}` : raw.set.group,
  order: raw.order ?? raw.position?.orderInSet,
  resolved: raw.resolved ?? raw.resolvedValue ?? undefined,
  read: raw.read ?? read,
  shape: raw.shape?.corner ? { corner: raw.shape.corner.replace(/^Corner/, '').replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase() } : undefined,
});

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A token's name from its id, as M3's tables read: md.comp.button.elevated.container.color → "Button elevated container color". */
/** The token's name from its key. Within a set whose tokens all share one component, the page already names it
 *  (the owner, 2026-12-06: "we are in the button"), so the name drops it: "Container color", not "Button container color". */
export const tokenName = (token: Token, shared = false): string => {
  const path = token.key.replace(/^md\.comp\./, '').split('.');
  const words = (shared && path.length > 1 ? path.slice(1) : path).join(' ').split('-').join(' ').replace(/\b(\w+) \1\b/g, '$1');
  const toggle = token.toggle && token.toggle !== 'none' ? ` - toggle (${token.toggle})` : '';
  return capital(words) + toggle;
};

/** A set's label: "common" → "Common", "colour:elevated" → "Color - Elevated", "size:xsmall" → "Size - Xsmall". */
export const setLabel = (set: string): string => {
  const [group, name] = set.split(':');
  const head = group === 'colour' ? 'Color' : capital(group!);
  return name ? `${head} - ${capital(name)}` : head;
};

/** What a token sets, for the subheads inside a state (the owner, 2026-12-06: group by size, spacing, colour, shape). */
const KINDS = ['Colour', 'Shape', 'Size', 'Spacing', 'Typography', 'Elevation', 'Opacity', 'Motion', 'Other'] as const;
/** Each kind's symbol in the Kind column (the owner, 2026-12-08). */
const KIND_ICON: Record<typeof KINDS[number], string> = {
  Colour: symbols.palette, Shape: symbols.roundedCorner, Size: symbols.straighten, Spacing: symbols.spaceBar, Typography: symbols.textFields,
  Elevation: symbols.layers, Opacity: symbols.opacity, Motion: symbols.animation, Other: symbols.moreHoriz,
};
const kindCell = (token: Token) => { const kind = kindOf(token); return `<span class="token-kind-icon" role="img" aria-label="${kind}" title="${kind}">${KIND_ICON[kind]}</span>`; };
export const kindOf = (token: Token): typeof KINDS[number] => {
  const kinds: Record<string, typeof KINDS[number]> = { colour: 'Colour', shape: 'Shape', typography: 'Typography', elevation: 'Elevation', easing: 'Motion' };
  if (kinds[token.kind]) return kinds[token.kind]!;
  const last = token.key.split('.').pop() ?? '';
  if (/opacity|opcaity/.test(last)) return 'Opacity';
  if (/space|spacing|gap|padding|margin|leading|trailing|offset|vertical|horizontal|top|bottom/.test(last)) return 'Spacing';
  if (/size|height|width|thickness|minimum|maximum/.test(last)) return 'Size';
  return 'Other';
};
const STATE_ORDER = ['enabled', 'disabled', 'hovered', 'focused', 'pressed', 'dragged', 'selected'];
export const tokenSets = (tokens: Token[]) => [...new Set(tokens.map(t => t.set))].sort((a, b) => SET_ORDER(a) - SET_ORDER(b) || a.localeCompare(b));
const SET_ORDER = (set: string) => set === 'common' ? 0 : set.startsWith('colour') ? 1 : 2;
const CORNER: Record<string, string> = { none: '0', 'extra-small': '4px', small: '8px', medium: '12px', large: '16px', 'large-increased': '20px', 'extra-large': '28px', 'extra-large-increased': '32px', 'extra-extra-large': '48px', full: '999px' };

const short = (value: unknown): string => {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') return value.replace(/^md\.(sys|ref)\./, '').replace(/^(color|measurement|shape|typescale|state|elevation)\./, '');
  return JSON.stringify(value);
};

// A role's swatch: the role as the site's theme draws it now (the theme picker, light or dark), its name on it; the
// hex shows on hover, read live (specs client). The baseline light hex stands in for a role the theme does not define.
// material's prefix for its colour variables (a Sass setting; md3.io builds with "mtrl"), and the M3 roles material does
// not define yet (surface-tint arrives in 3.18.0): shown by name only, with no swatch, since a baseline hex would ignore
// the chosen theme (material and conformance, 2026-12-06).
const PREFIX = 'mtrl';
const NOT_MATERIAL = new Set(['surface-tint', 'background', 'on-background']);
/** The role M3 pairs with a swatch's role, so its name reads in any theme: primary carries on-primary, on-primary
 *  carries primary, a surface carries on-surface. */
const pairOf = (name: string): string => {
  if (name === 'inverse-surface') return 'inverse-on-surface';
  if (name === 'inverse-on-surface' || name === 'inverse-primary') return 'inverse-surface';
  if (name === 'outline') return 'surface';
  if (name === 'shadow' || name === 'scrim') return 'surface-container-lowest';
  if (name.startsWith('on-')) return name.slice(3).replace(/-fixed-variant$/, '-fixed');
  if (name.startsWith('surface') || name === 'outline-variant') return 'on-surface';
  return `on-${name.replace(/-fixed-dim$/, '-fixed')}`;
};
const swatch = (role: { name: string; light?: string }, label = role.name) => NOT_MATERIAL.has(role.name)
  ? `<span class="token-role-only"><span>${escape(role.name)}</span><span class="token-role-only__note">not yet a material role</span></span>`
  : `<span class="token-swatch" data-role="${escape(role.name)}" style="--swatch:var(--${PREFIX}-sys-color-${escape(role.name)}${role.light ? `, ${escape(role.light)}` : ''});--swatch-on:var(--${PREFIX}-sys-color-${escape(pairOf(role.name))}, var(--${PREFIX}-sys-color-on-surface))"><span>${escape(label)}</span></span>`;

/** M3's value, drawn, with its full value on it (the owner, 2026-12-06: the full value in the swatch, no tooltip):
 *  a colour swatch named by its full role, a corner, a raised tile or "Aa" over the value, or the value as text. */
export const visual = (token: Token): string => {
  const value = token.value === null || token.value === undefined ? '' : String(token.value);
  const reference = /^md\./.test(value);
  // The system token without md.sys. (the column is M3's), breaking only after a dot.
  const ref = reference ? `<span class="token-value__ref">${escape(value.replace(/^md\.(sys|ref)\./, '')).split('.').join('.<wbr>')}</span>` : '';
  if (token.kind === 'colour' && token.colour?.role?.startsWith('md.sys.color.')) {
    return `<span class="token-value token-value--colour">${swatch({ name: token.colour.role.replace(/^md\.sys\.color\./, ''), light: token.colour.light })}</span>`;
  }
  if (token.kind === 'shape') {
    // The owner, 2026-12-06: the corner's name inside the shape, "full", not shape.corner.full.
    const corner = (token.shape?.corner ?? (reference ? value.split('.').pop()! : value)).replace(/^value-/, '');
    const radius = CORNER[corner] ?? (/^\d+(\.\d+)?(dp|px)$/.test(corner) ? `${parseFloat(corner)}px` : /^\d+(\.\d+)?%$/.test(corner) ? corner : '12px');
    return `<span class="token-value token-value--shape"><span class="token-shape" style="--corner:${radius}">${corner ? escape(corner) : ''}</span></span>`;
  }
  if (token.kind === 'elevation') return `<span class="token-value token-value--elevation"><span class="token-tile"></span>${ref}</span>`;
  // The kind's own column names typography now; the box keeps the value (the owner, 2026-12-08: no "Aa").
  if (token.kind === 'typography') return `<span class="token-value token-value--type">${ref || escape(short(token.resolved ?? token.value))}</span>`;
  const resolved = token.resolved === null || token.resolved === undefined ? '' : String(token.resolved);
  if (reference) return `<span class="token-value">${resolved ? `<span>${escape(short(resolved))}</span>` : ''}${ref}</span>`;
  return `<span class="token-value">${escape(short(token.resolved ?? token.value))}</span>`;
};

/** Display option (the owner, 2026-12-13): hide Compose Material 3 from all Specs pages until it is further along. */
export const COMPOSE_SHOWN = false;
let composeShown = COMPOSE_SHOWN;
export const isComposeShown = (): boolean => composeShown;
export const setComposeShown = (shown = COMPOSE_SHOWN): void => { composeShown = shown; };

// Flutter's column stays out of the list for now (the owner, 2026-12-06); Compose follows COMPOSE_SHOWN.
const ALL_IMPLEMENTATIONS = [['material', 'material'], ['compose', 'Compose Material 3']] as const;
const visibleImplementations = () => (composeShown ? ALL_IMPLEMENTATIONS : ALL_IMPLEMENTATIONS.slice(0, 1));
export const statusOf = (status: string) => {
  if (status === 'match' || status === 'measured') return 'match';
  // Compose names a token but its value was not compared with M3's (the owner, 2026-12-10): declared, never a match.
  if (status === 'has-value') return 'declared';
  // The legacy generated non-match is not a confirmation either; only explicit differs is confirmed.
  if (status === 'drift-candidate' || status === 'has-value-different') return 'candidate';
  if (status === 'differs') return 'differs';
  if (status === 'not-yet-measured' || status === 'measured-planned') return 'not-yet-measured';
  if (status === 'not-measurable') return 'not-measurable';
  if (status === 'accepted-deviation') return 'accepted-deviation';
  if (status === 'not-implemented') return 'not-implemented';
  return status === 'not-applicable' ? 'not-applicable' : 'no-value';
};
const STATUS_LABEL: Record<string, string> = { match: 'Matches M3', declared: 'Declared, not compared', differs: 'Differs from M3', candidate: 'Generated, not yet confirmed', 'no-value': 'No value', 'not-applicable': 'Not applicable', 'not-yet-measured': 'Not yet measured', 'not-measurable': 'Not measurable', 'accepted-deviation': 'Accepted deviation', 'not-implemented': 'Not implemented', 'retired-in-m3': 'Retired in M3' };

/** A material token with no status has not been measured yet; an explicit 'no-value' has no M3 value to measure and
 *  sits outside the denominator, like not-applicable (Atlas, 2026-12-10: the README identity). Other implementations'
 *  no-value means not declared, and stays in. */
export const implementationStatus = (token: Token, id: string) => {
  if (token.retiredInM3 === true) return 'retired-in-m3';
  const raw = token.implementations?.[id]?.status;
  const status = statusOf(raw ?? '');
  return id === 'material' && status === 'no-value' && raw !== 'no-value' ? 'not-yet-measured' : status;
};

/** Coverage counts both matching and differing values; it never treats a rounded 100% as full coverage.
 *  An accepted deviation stays in the denominator (total) and counts as accounted for, but it is
 *  not measured: it never joins valued, match or the share. */
export function tokenCoverage(tokens: Token[], id: string) {
  const statuses = tokens.map(t => implementationStatus(t, id));
  const match = statuses.filter(s => s === 'match').length;
  const differs = statuses.filter(s => s === 'differs').length;
  const declared = statuses.filter(s => s === 'declared').length;
  const candidate = statuses.filter(s => s === 'candidate').length;
  const notYetMeasured = statuses.filter(s => s === 'not-yet-measured').length;
  const notMeasurable = statuses.filter(s => s === 'not-measurable').length;
  const notApplicable = statuses.filter(s => s === 'not-applicable').length;
  const retiredInM3 = statuses.filter(s => s === 'retired-in-m3').length;
  const acceptedDeviation = statuses.filter(s => s === 'accepted-deviation').length;
  const notImplemented = statuses.filter(s => s === 'not-implemented').length;
  // Only material's explicit no-value leaves the denominator (see implementationStatus).
  const noValue = id === 'material' ? statuses.filter(s => s === 'no-value').length : 0;
  const valued = match + differs + candidate + declared, rawTotal = tokens.length, total = rawTotal - notApplicable - noValue - retiredInM3;
  return { statuses, match, differs, declared, candidate, notYetMeasured, notMeasurable, notApplicable, noValue, retiredInM3, acceptedDeviation, notImplemented, valued, accounted: valued + acceptedDeviation, total, rawTotal, share: total ? Math.round(100 * valued / total) : 0,
    state: valued === 0 ? 'none' : valued === total ? 'full' : 'partial' };
}

/** One token per M3 key, as material's headline counts them (Atlas, 2026-12-09): a key leaves when material marks every
 *  row of it not applicable or without an M3 value; of its rows, one where this implementation applies stands for it. */
const OUTSIDE = ['not-applicable', 'no-value', 'retired-in-m3'];
const byKey = (tokens: Token[]) => {
  const keys = new Map<string, Token[]>();
  for (const token of tokens) keys.set(token.key, [...(keys.get(token.key) ?? []), token]);
  return [...keys.values()];
};
export function uniqueApplicable(tokens: Token[], id = 'compose'): Token[] {
  return byKey(tokens).filter(rows => !rows.every(t => OUTSIDE.includes(implementationStatus(t, 'material'))))
    .map(rows => rows.find(t => !OUTSIDE.includes(implementationStatus(t, id))) ?? rows[0]!);
}
/** The keys outside material's coverage, each once: not applicable, or with no M3 value. */
export function excludedKeys(tokens: Token[]) {
  const outside = byKey(tokens).map(rows => rows.map(t => implementationStatus(t, 'material'))).filter(statuses => statuses.every(s => OUTSIDE.includes(s)));
  const noValue = outside.filter(statuses => statuses.every(s => s === 'no-value')).length;
  const retiredInM3 = outside.filter(statuses => statuses.every(s => s === 'retired-in-m3')).length;
  return { notApplicable: outside.length - noValue - retiredInM3, noValue, retiredInM3 };
}

/** Whether an implementation has a value (matching M3 or not) for any of these tokens. */
export const hasValues = (tokens: Token[], id: string) => tokens.some(t => ['match', 'declared', 'differs', 'candidate'].includes(implementationStatus(t, id)));

const DOT: Record<string, string> = { match: 'match', declared: 'declared', differs: 'drift', candidate: 'candidate', 'not-yet-measured': 'not-yet-measured', 'not-measurable': 'not-measurable', 'no-value': 'no-value', 'not-applicable': 'not-applicable', 'accepted-deviation': 'accepted-deviation', 'not-implemented': 'not-implemented' };
export const dot = (status: string, label = '') => `<span class="status-dot status-dot--${DOT[status]}"${label ? ` role="img" aria-label="${escape(label)}" title="${escape(label)}"` : ' aria-hidden="true"'}></span>`;
/** A token's status as an icon in a circle (the owner, 2026-12-08): a check for a match (its value is M3's, shown once
 *  in M3's column), a cross for a difference, a clock for a value not measured yet, a dash for none; the rings
 *  (generated, not measurable, not applicable) keep their outline. */
const MARK: Record<string, string> = { match: symbols.check, declared: symbols.check, differs: symbols.close, candidate: symbols.close, 'not-yet-measured': symbols.schedule, 'no-value': symbols.remove, 'not-measurable': symbols.visibilityOff, 'not-applicable': '', 'accepted-deviation': symbols.checkBox, 'not-implemented': symbols.code, 'retired-in-m3': symbols.archive };
const mark = (status: string, label = '') => `<span class="token-mark token-mark--${status}"${label ? ` role="img" aria-label="${escape(label)}"` : ' aria-hidden="true"'}>${MARK[status] ?? ''}</span>`;

// An implementation's value: a colour as the same swatch as M3's, in the scheme shown, its role on hover (the owner,
// 2026-12-06); anything else as text. A colour whose role does not resolve draws M3's swatch when it matches M3.
const issueLink = (issue?: string): string => {
  if (!issue) return '';
  const url = /^https?:\/\//.test(issue) ? issue : /^[\w.-]+\/[\w.-]+#\d+$/.test(issue) ? `https://github.com/${issue.replace('#', '/issues/')}` : '';
  return url ? ` <a class="text-link" href="${escape(url)}">${escape(issue)}</a>` : ` ${escape(issue)}`;
};

export const cell = (token: Token, id: string, label: string, roles: Roles) => {
  const impl = token.implementations?.[id] ?? { value: null, status: 'no-value' };
  const status = implementationStatus(token, id);
  const said = `${label}: ${STATUS_LABEL[status]}`;
  if (status === 'retired-in-m3') return `<span class="token-impl token-impl--retired-in-m3" data-col="${id}">${mark(status, said)}<span class="token-impl__value">Retired in M3</span></span>`;
  if (status === 'accepted-deviation') {
    // The exporter's reason often repeats the label ("Accepted deviation: …"); the cell already shows it above.
    const reason = impl.reason?.replace(/^accepted deviation:\s*/i, '');
    const detail = `${reason ? escape(referenceProse(reason)) : STATUS_LABEL[status]}${issueLink(impl.issue)}`;
    return `<span class="token-impl token-impl--accepted-deviation" data-col="${id}"><span class="token-impl__value" title="${escape(said)}">${escape(STATUS_LABEL[status])}</span>${mark(status, said)}<span class="token-impl__detail">${detail}</span></span>`;
  }
  // A match repeats M3's value, and the states without a value have nothing to show: the mark alone, the value on hover.
  if (!['differs', 'candidate', 'declared'].includes(status)) return `<span class="token-impl token-impl--${status}" data-col="${id}" title="${escape(status === 'match' ? `${short(impl.value)} · ${said}` : said)}">${mark(status, said)}</span>`;
  if (token.kind === 'colour' && typeof impl.value === 'string') {
    const m3Role = token.colour?.role?.startsWith('md.sys.color.') ? roles.get(roleKey(token.colour.role)) : undefined;
    const role = roles.get(roleKey(impl.value)) ?? (status === 'match' ? m3Role : undefined);
    // material's colours are measured as computed values and compared in the baseline schemes (conformance, 2026-12-06).
    const how = id === 'material' ? ' · Checked against the baseline light and dark schemes' : '';
    if (role) return `<span class="token-impl token-impl--colour" data-col="${id}" title="${escape(`${impl.value} · ${said}${how}`)}">${mark(status, said)}${swatch(role)}</span>`;
  }
  return `<span class="token-impl" data-col="${id}">${mark(status, said)}<span class="token-impl__value" title="${escape(short(impl.value))}">${escape(short(impl.value))}</span></span>`;
};

/** Shared folder label: the caller supplies plain text or a component link. */
export const tokenFolderLabel = (labelHtml: string, count: number): string => `<span class="token-group__icon" aria-hidden="true">${symbols.folder}</span><span class="token-group__name">${labelHtml}</span><span class="token-group__count">${count}</span>`;

/** Display name for a shared token's canonical owner family (e.g. "buttons" -> "Buttons", "text-fields" -> "Text fields"). */
export const ownerLabel = (owner: string): string => capital(owner.replaceAll('-', ' '));

export interface TokenCellParts {
  token: string;
  kind: string;
  spec: string;
  material: string;
  compose?: string;
}

/** Per-column cell HTML for both the static token table and the virtual M3 vlist table. */
export const tokenCellParts = (token: Token, roles: Roles, shared = false): TokenCellParts => {
  const parts: TokenCellParts = {
    token: `<span class="token-row__name">${escape(tokenName(token, shared))}<span class="token-row__key">${escape(shared ? token.key.replace(/^md\.comp\.[^.]+\./, '') : token.key)}</span>${token.shared && token.owner ? `<span class="token-row__shared">shared with ${escape(ownerLabel(token.owner))}</span>` : ''}</span>`,
    kind: kindCell(token),
    spec: visual(token),
    material: cell(token, 'material', 'material', roles),
  };
  if (composeShown) parts.compose = cell(token, 'compose', 'Compose Material 3', roles);
  return parts;
};

/** Shared cell contents for both a component table and the virtual Matrix. */
export const tokenCells = (token: Token, roles: Roles, shared = false): string => {
  const parts = tokenCellParts(token, roles, shared);
  return parts.token + parts.kind + parts.spec + parts.material + (parts.compose ?? '');
};
export const tokenColumns = () => `<div class="token-colhead" aria-hidden="true"><span>Token</span><span class="token-colhead__kind">Kind</span><span>Material Design 3</span>${visibleImplementations().map(([id, label]) => `<span data-col="${id}">${label}</span>`).join('')}</div>`;
const conditionalStatuses = ['declared', 'candidate', 'not-yet-measured', 'not-measurable', 'not-applicable', 'accepted-deviation', 'not-implemented', 'retired-in-m3'] as const;
export const tokenStatuses = (token: Token) => [...new Set(visibleImplementations().map(([id]) => implementationStatus(token, id)))];
export const hasTokenStatus = (tokens: Token[], status: string) => tokens.some(t => tokenStatuses(t).includes(status as ReturnType<typeof implementationStatus>));
export const hasCandidates = (tokens: Token[]) => hasTokenStatus(tokens, 'candidate');
export const tokenLegend = (tokens: Token[] = [], shown = tokens) => `<ul class="token-legend" aria-label="Legend">${(['match', 'differs', 'no-value'] as const).map(s => `<li>${mark(s)}${STATUS_LABEL[s]}</li>`).join('')}${conditionalStatuses.filter(s => hasTokenStatus(tokens, s)).map(s => `<li data-status-legend="${s}"${s === 'candidate' ? ' data-candidate-legend' : ''}${hasTokenStatus(shown, s) ? '' : ' hidden'}>${mark(s)}${STATUS_LABEL[s]}</li>`).join('')}</ul>`;

const measured = (t: Token) => ['match', 'differs', 'candidate'].includes(implementationStatus(t, 'material'));

/** The token table: a set menu, the folders by state, a row per token. Rendered whole; the client shows one set. */
export function tokenTable(componentName: string, tokens: Token[], m: (tag: string, attrs: Record<string, string | number | boolean | undefined>, children?: string) => string, title: string, roles: Roles = new Map(), unmapped: Unmapped[] = []): string {
  const sets = tokenSets(tokens);
  const options = sets.map(set => m('select-option', { value: set }, escape(`${componentName} - ${setLabel(set)}`))).join('');
  const firstCount = tokens.filter(t => t.set === sets[0] && measured(t)).length;
  const header = `<div class="matrix-header" role="search"><div class="matrix-toolbar token-toolbar">${title ? `<div class="sr-only">${escape(title)}</div>` : ''}${m('select', { variant: 'outlined', density: 'compact', label: 'Token set', value: sets[0], class: 'token-set' }, options)}`
    // Only the tokens material measures in the selected set.
    + m('button', { variant: 'outlined', toggle: true, icon: symbols.straighten, class: 'token-measured', 'aria-label': `Only the tokens material measures in this set (${firstCount})`, title: `Only the tokens material measures in this set (${firstCount})` }, `${firstCount} measured`)
    + m('search', { placeholder: 'Search tokens', 'aria-label': 'Search tokens', 'no-expand-on-focus': true, class: 'token-search' })
    + m('icon-button', { icon: symbols.unfoldMore, 'aria-label': 'Open every group', 'aria-pressed': 'false', class: 'token-unfold', 'data-icon-open': symbols.unfoldLess, 'data-icon-closed': symbols.unfoldMore }) + `</div></div>`;
  const colhead = tokenColumns();
  const body = sets.map((set, index) => {
    const mine = tokens.filter(t => t.set === set);
    const shared = new Set(mine.map(t => t.key.replace(/^md\.comp\./, '').split('.')[0])).size === 1;
    const groups = [...new Set(mine.map(t => t.stateGroup))].sort((a, b) => (STATE_ORDER.indexOf(a) + 99) % 99 - (STATE_ORDER.indexOf(b) + 99) % 99);
    return `<section class="token-set-body" data-set="${escape(set)}" data-measured-count="${mine.filter(measured).length}"${index ? ' hidden' : ''}>` + groups.map((group, g) => {
      const rows = mine.filter(t => t.stateGroup === group).sort((a, b) => KINDS.indexOf(kindOf(a)) - KINDS.indexOf(kindOf(b)) || (a.order ?? 0) - (b.order ?? 0) || a.key.localeCompare(b.key));
      const several = new Set(rows.map(kindOf)).size > 1;
      const row = (t: Token, i: number) => (several && (i === 0 || kindOf(rows[i - 1]!) !== kindOf(t)) ? `<li class="token-kind">${kindOf(t)}</li>` : '')
        + `<li class="token-row" data-text="${escape(`${tokenName(t, shared)} ${t.key}`.toLowerCase())}"${measured(t) ? ' data-measured' : ''}${t.shared ? ' data-shared' : ''}${hasCandidates([t]) ? ' data-candidate' : ''} data-token-statuses="${tokenStatuses(t).join(' ')}">${tokenCells(t, roles, shared)}</li>`;
      return `<details class="token-group"${g === 0 ? ' open' : ''}><summary>${tokenFolderLabel(escape(capital(group)), rows.length)}${symbols.expandMore}</summary>`
        + `<ul class="token-rows">${rows.map(row).join('')}</ul></details>`;
    }).join('') + `</section>`;
  }).join('');
  // material's measurements with no M3 token, after the sets: their own short folder.
  const extra = unmapped.length ? `<details class="token-group token-unmapped"><summary><span class="token-group__icon" aria-hidden="true">${symbols.folder}</span><span class="token-group__name">Measured by material, with no M3 token</span><span class="token-group__count">${unmapped.length}</span>${symbols.expandMore}</summary>`
    + `<ul class="token-rows">${unmapped.map(row => `<li class="token-row token-row--unmapped" data-text="${escape(`${row.property} ${row.row}`.toLowerCase())}" data-measured><span class="token-row__name">${escape(row.property)}<span class="token-row__key">${escape(row.row)}</span></span><span aria-hidden="true"></span><span class="token-impl" data-col="material"><span class="token-impl__value">${escape(short(row.materialValue))}</span></span></li>`).join('')}</ul></details>` : '';
  return `<div class="token-table" data-impls="${visibleImplementations().length}">${header}<p class="token-note">A colour token names a role, not a fixed colour. A match means the same role. Swatches show each role in the theme you have chosen.</p>${colhead}${body}<p class="token-empty" hidden>No token of this set matches.</p>${extra}</div>`;
}

/** The marks' legend for the token table, shown just before it (the owner, 2026-12-11); the first set is the one shown. */
export const tokenTableLegend = (tokens: Token[]) => {
  const first = tokenSets(tokens)[0];
  return tokenLegend(tokens, tokens.filter(t => t.set === first));
};
