// Read-only JSON API over the in-memory Specs index (modelled on vlist.io/src/api/books.ts).
//
// Endpoints:
//   GET /api/specs/<reference>/tokens     — paged, sortable, filterable, searchable token rows + group counts
//   GET /api/specs/<reference>/components — per-component counts per implementation + family groups
//   GET /api/specs/<reference>/stats      — headline summary figures, dates, kinds and status counts
import { componentFamilyOf } from './component-directory';
import { queryTokens, type SortOrder, type TokenSortColumn } from './specs-db';
import { exportSummary, shortCommit } from './specs-export';
import { matrixTokens } from './specs';
import {
  implementationStatus,
  isComposeShown,
  kindOf,
  tokenCellParts,
  tokenCoverage,
  tokenName,
  type Token,
  type TokenCellParts,
} from './specs-tokens';

export const SPECS_REFERENCES = ['m3'] as const;
export type SpecsReference = (typeof SPECS_REFERENCES)[number];

export const DEFAULT_LIMIT = 50;
export const MAX_LIMIT = 200;
const MAX_OFFSET = 100_000;
const MAX_QUERY_LENGTH = 200;

export const TOKEN_SORT_COLUMNS = ['position', 'component', 'name', 'key', 'kind', 'material', 'compose'] as const;
export const COMPONENT_SORT_COLUMNS = ['name', 'family', 'total', 'match', 'differs', 'percent', 'candidate', 'notImplemented'] as const;
export type ComponentSortColumn = (typeof COMPONENT_SORT_COLUMNS)[number];

const ALLOWED_STATUSES = new Set([
  'match',
  'differs',
  'declared',
  'candidate',
  'not-yet-measured',
  'not-measurable',
  'not-applicable',
  'not-implemented',
  'accepted-deviation',
  'no-value',
]);

const API_HEADERS = {
  'Cache-Control': 'public, max-age=300',
  'X-Robots-Tag': 'noindex',
  'Access-Control-Allow-Origin': '*',
} as const;

const ERROR_HEADERS = {
  'X-Robots-Tag': 'noindex',
  'Access-Control-Allow-Origin': '*',
} as const;

export const isSpecsReference = (value: string): value is SpecsReference =>
  (SPECS_REFERENCES as readonly string[]).includes(value);

const clampInt = (raw: string | null, fallback: number, min: number, max: number): number => {
  if (raw === null || raw.trim() === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
};

const parseCsv = (raw: string | null): string[] =>
  (raw ?? '').split(',').map(part => part.trim()).filter(Boolean);

const parseOrder = (params: URLSearchParams): { order: SortOrder } | { error: string } => {
  const raw = (params.get('order') ?? params.get('direction') ?? 'asc').trim().toLowerCase();
  if (raw === 'asc' || raw === 'desc') return { order: raw };
  return { error: `Invalid order "${raw}"; expected "asc" or "desc"` };
};

const pct = (conforming: number, total: number): number | null =>
  total > 0 ? Math.round((conforming * 100) / total) : null;

export interface ParsedTokenQuery {
  offset: number;
  limit: number;
  sort: TokenSortColumn;
  order: SortOrder;
  q: string;
  components: string[];
  kinds: string[];
  material: string[];
  compose: string[];
}

export function parseTokenQuery(params: URLSearchParams): { value: ParsedTokenQuery } | { error: string } {
  const rawSort = (params.get('sort') ?? 'position').trim();
  if (!(TOKEN_SORT_COLUMNS as readonly string[]).includes(rawSort)) {
    return { error: `Invalid sort "${rawSort}"; expected one of: ${TOKEN_SORT_COLUMNS.join(', ')}` };
  }
  const orderResult = parseOrder(params);
  if ('error' in orderResult) return orderResult;

  const material = parseCsv(params.get('material'));
  const compose = parseCsv(params.get('compose'));
  for (const status of [...material, ...compose]) {
    if (!ALLOWED_STATUSES.has(status)) {
      return { error: `Invalid status "${status}"` };
    }
  }

  return {
    value: {
      offset: clampInt(params.get('offset'), 0, 0, MAX_OFFSET),
      limit: clampInt(params.get('limit'), DEFAULT_LIMIT, 1, MAX_LIMIT),
      sort: rawSort as TokenSortColumn,
      order: orderResult.order,
      q: (params.get('q') ?? '').trim().slice(0, MAX_QUERY_LENGTH),
      components: parseCsv(params.get('component')),
      kinds: parseCsv(params.get('kind')),
      material,
      compose,
    },
  };
}

export interface ParsedComponentQuery {
  offset: number;
  limit: number;
  sort: ComponentSortColumn;
  order: SortOrder;
  family: string;
  q: string;
}

export function parseComponentQuery(params: URLSearchParams): { value: ParsedComponentQuery } | { error: string } {
  const rawSort = (params.get('sort') ?? 'name').trim();
  if (!(COMPONENT_SORT_COLUMNS as readonly string[]).includes(rawSort)) {
    return { error: `Invalid sort "${rawSort}"; expected one of: ${COMPONENT_SORT_COLUMNS.join(', ')}` };
  }
  const orderResult = parseOrder(params);
  if ('error' in orderResult) return orderResult;

  return {
    value: {
      offset: clampInt(params.get('offset'), 0, 0, MAX_OFFSET),
      limit: clampInt(params.get('limit'), MAX_LIMIT, 1, MAX_LIMIT),
      sort: rawSort as ComponentSortColumn,
      order: orderResult.order,
      family: (params.get('family') ?? '').trim(),
      q: (params.get('q') ?? '').trim().slice(0, MAX_QUERY_LENGTH),
    },
  };
}

const formatTokenValue = (value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  return String(value);
};

export interface SpecsTokenApiItem {
  id: string;
  component: string;
  componentName: string;
  componentHref: string | null;
  key: string;
  name: string;
  kind: string;
  spec: string | null;
  material: { status: string; value: string | null };
  compose?: { status: string; value: string | null };
  shared: boolean;
  owner?: string;
  cells: TokenCellParts;
  html: string;
}

export function specsApiTokens(reference: SpecsReference, query: ParsedTokenQuery) {
  const tokens = matrixTokens();
  if (!tokens) return null;
  const showCompose = isComposeShown();
  const result = queryTokens(tokens.db, {
    q: query.q,
    material: query.material,
    compose: showCompose ? query.compose : [],
    kinds: query.kinds,
    components: query.components,
    sort: query.sort,
    order: query.order,
    offset: query.offset,
    limit: query.limit,
  });
  const items: SpecsTokenApiItem[] = result.rows.map(({ component, token }) => {
    const owner = tokens.owners.get(component)!;
    const cells = tokenCellParts(token, owner.roles, true);
    const item: SpecsTokenApiItem = {
      id: `${component}:${token.key}`,
      component,
      componentName: tokens.names.get(component) ?? component,
      componentHref: tokens.pages.get(component) ?? null,
      key: token.key,
      name: tokenName(token),
      kind: kindOf(token),
      spec: formatTokenValue(token.value),
      material: {
        status: implementationStatus(token, 'material'),
        value: formatTokenValue(token.implementations?.material?.value),
      },
      shared: Boolean(token.shared),
      ...(token.owner ? { owner: token.owner } : {}),
      cells,
      html: `<div class="token-row">${cells.token}${cells.kind}${cells.spec}${cells.material}${cells.compose ?? ''}</div>`,
    };
    if (showCompose) {
      item.compose = {
        status: implementationStatus(token, 'compose'),
        value: formatTokenValue(token.implementations?.compose?.value),
      };
    }
    return item;
  });

  return {
    reference,
    items,
    total: result.total,
    offset: query.offset,
    limit: query.limit,
    hasMore: query.offset + items.length < result.total,
    sort: query.sort,
    order: query.order,
    candidate: result.candidate,
    statusCounts: result.statusCounts,
    groups: result.groups,
  };
}

export interface SpecsComponentApiItem {
  id: string;
  name: string;
  family: string;
  href: string | null;
  sharedCount: number;
  sharedOwners: string[];
  material: {
    total: number;
    match: number;
    differs: number;
    candidate: number;
    notImplemented: number;
    notMeasurable: number;
    acceptedDeviation: number;
    percent: number | null;
  };
  compose?: {
    total: number;
    match: number;
    differs: number;
    declared: number;
    percent: number | null;
  };
}

const buildComponentRows = (): SpecsComponentApiItem[] | null => {
  const tokens = matrixTokens();
  if (!tokens) return null;
  const summary = exportSummary();
  const showCompose = isComposeShown();
  const rows: SpecsComponentApiItem[] = [];
  for (const [id, own] of tokens.owners) {
    const ownedTokens = own.tokens.filter(t => !t.shared);
    const sharedTokens = own.tokens.filter(t => t.shared);
    const cardTokens = ownedTokens.length ? ownedTokens : own.tokens;
    const familyTotals = summary?.families?.[id];
    const cov = tokenCoverage(cardTokens, 'material');
    const matTotal = familyTotals?.denominator ?? cov.total;
    const matMatch = familyTotals?.match ?? cov.match;
    const matDiffers = familyTotals?.differs ?? cov.differs;
    const matCandidate = familyTotals?.candidate ?? cardTokens.filter(t => implementationStatus(t, 'material') === 'candidate').length;
    const matNotImpl = familyTotals?.notImplemented ?? cardTokens.filter(t => implementationStatus(t, 'material') === 'not-implemented').length;
    const matNotMeas = familyTotals?.notMeasurable ?? cardTokens.filter(t => implementationStatus(t, 'material') === 'not-measurable').length;
    const matAccepted = familyTotals?.acceptedDeviation ?? cardTokens.filter(t => implementationStatus(t, 'material') === 'accepted-deviation').length;

    const item: SpecsComponentApiItem = {
      id,
      name: tokens.names.get(id) ?? id,
      family: componentFamilyOf(id)?.name ?? 'All other components',
      href: tokens.pages.get(id) ?? null,
      sharedCount: sharedTokens.length,
      sharedOwners: [...new Set(sharedTokens.map(t => t.owner).filter((o): o is string => !!o))],
      material: {
        total: matTotal,
        match: matMatch,
        differs: matDiffers,
        candidate: matCandidate,
        notImplemented: matNotImpl,
        notMeasurable: matNotMeas,
        acceptedDeviation: matAccepted,
        percent: pct(matMatch + matAccepted, matTotal),
      },
    };
    if (showCompose) {
      const cc = tokenCoverage(cardTokens, 'compose');
      item.compose = {
        total: cc.total,
        match: cc.match,
        differs: cc.differs,
        declared: cardTokens.filter(t => implementationStatus(t, 'compose') === 'declared').length,
        percent: pct(cc.match + cc.acceptedDeviation, cc.total),
      };
    }
    rows.push(item);
  }
  return rows;
};

const compareComponents = (a: SpecsComponentApiItem, b: SpecsComponentApiItem, sort: ComponentSortColumn): number => {
  switch (sort) {
    case 'family': return a.family.localeCompare(b.family, 'en') || a.name.localeCompare(b.name, 'en');
    case 'total': return a.material.total - b.material.total || a.name.localeCompare(b.name, 'en');
    case 'match': return a.material.match - b.material.match || a.name.localeCompare(b.name, 'en');
    case 'differs': return a.material.differs - b.material.differs || a.name.localeCompare(b.name, 'en');
    case 'percent': return (a.material.percent ?? -1) - (b.material.percent ?? -1) || a.name.localeCompare(b.name, 'en');
    case 'candidate': return a.material.candidate - b.material.candidate || a.name.localeCompare(b.name, 'en');
    case 'notImplemented': return a.material.notImplemented - b.material.notImplemented || a.name.localeCompare(b.name, 'en');
    case 'name':
    default: return a.name.localeCompare(b.name, 'en');
  }
};

export function specsApiComponents(reference: SpecsReference, query: ParsedComponentQuery) {
  const all = buildComponentRows();
  if (!all) return null;
  let filtered = all;
  if (query.family) {
    const needle = query.family.toLowerCase();
    filtered = filtered.filter(c => c.family.toLowerCase() === needle);
  }
  if (query.q) {
    const words = query.q.toLowerCase().split(/\s+/).filter(Boolean);
    filtered = filtered.filter(c => {
      const hay = `${c.name} ${c.id} ${c.family}`.toLowerCase();
      return words.every(w => hay.includes(w));
    });
  }
  const families: Record<string, number> = {};
  for (const row of filtered) families[row.family] = (families[row.family] ?? 0) + 1;

  const factor = query.order === 'desc' ? -1 : 1;
  const sorted = [...filtered].sort((a, b) => factor * compareComponents(a, b, query.sort));
  const items = sorted.slice(query.offset, query.offset + query.limit);

  return {
    reference,
    items,
    total: sorted.length,
    offset: query.offset,
    limit: query.limit,
    hasMore: query.offset + items.length < sorted.length,
    sort: query.sort,
    order: query.order,
    families,
  };
}

export function specsApiStats(reference: SpecsReference) {
  const tokens = matrixTokens();
  if (!tokens) return null;
  const summary = exportSummary();
  const showCompose = isComposeShown();
  const ownedEntries = tokens.entries.filter(({ token }) => !token.shared);

  const kinds: Record<string, number> = {};
  const materialStatuses: Record<string, number> = {};
  const composeStatuses: Record<string, number> = {};
  for (const { token } of ownedEntries) {
    const k = kindOf(token);
    kinds[k] = (kinds[k] ?? 0) + 1;
    const ms = implementationStatus(token, 'material');
    materialStatuses[ms] = (materialStatuses[ms] ?? 0) + 1;
    if (showCompose) {
      const cs = implementationStatus(token, 'compose');
      composeStatuses[cs] = (composeStatuses[cs] ?? 0) + 1;
    }
  }

  const ownList = [...tokens.owners.values()];
  const latestMeasured = ownList
    .map(o => o.measured)
    .filter((m): m is NonNullable<typeof m> => !!m)
    .sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;

  const mat = summary?.material;
  const matTotal = mat?.denominator ?? ownedEntries.length;
  const matMatch = mat?.match ?? (materialStatuses.match ?? 0);
  const matAccepted = mat?.acceptedDeviation ?? (materialStatuses['accepted-deviation'] ?? 0);

  const response: Record<string, unknown> = {
    reference,
    references: [...SPECS_REFERENCES],
    components: tokens.owners.size,
    material: {
      version: summary?.meta.version ?? null,
      commit: summary?.meta.commit ? shortCommit(summary.meta.commit) : null,
      exportedAt: summary?.meta.generatedAt ?? null,
      measuredDate: latestMeasured?.date ?? summary?.meta.date ?? null,
      total: matTotal,
      match: matMatch,
      differs: mat?.differs ?? (materialStatuses.differs ?? 0),
      candidate: mat?.candidate ?? (materialStatuses.candidate ?? 0),
      notImplemented: mat?.notImplemented ?? (materialStatuses['not-implemented'] ?? 0),
      notMeasurable: mat?.notMeasurable ?? (materialStatuses['not-measurable'] ?? 0),
      acceptedDeviation: matAccepted,
      excludedNotApplicable: mat?.notApplicable ?? (materialStatuses['not-applicable'] ?? 0),
      excludedNoValue: mat?.noValue ?? (materialStatuses['no-value'] ?? 0),
      percent: pct(matMatch + matAccepted, matTotal),
    },
    kinds,
    statuses: {
      material: materialStatuses,
      ...(showCompose ? { compose: composeStatuses } : {}),
    },
  };

  if (showCompose && summary?.compose) {
    const comp = summary.compose;
    response.compose = {
      version: comp.version ?? null,
      date: comp.date ?? null,
      total: comp.denominator,
      valued: comp.valued,
      match: comp.match,
      differs: comp.differs,
      declared: comp.declared,
      percent: pct(comp.match + comp.acceptedDeviation, comp.denominator),
    };
  }

  return response;
}

const SPECS_API_RE = /^\/api\/specs\/([a-z0-9-]+)\/(tokens|components|stats)\/?$/;

/** Handle GET /api/specs/<reference>/(tokens|components|stats). Returns null if the path does not match. */
export function handleSpecsApi(path: string, params: URLSearchParams): Response | null {
  const match = SPECS_API_RE.exec(path);
  if (!match) return null;
  const [, ref, endpoint] = match;
  if (!isSpecsReference(ref!)) {
    return Response.json(
      { error: `Unknown specs reference "${ref}"`, references: [...SPECS_REFERENCES] },
      { status: 404, headers: ERROR_HEADERS },
    );
  }

  if (endpoint === 'tokens') {
    const parsed = parseTokenQuery(params);
    if ('error' in parsed) return Response.json({ error: parsed.error }, { status: 400, headers: ERROR_HEADERS });
    const body = specsApiTokens(ref, parsed.value);
    return body
      ? Response.json(body, { headers: API_HEADERS })
      : Response.json({ error: 'Specs token export unavailable' }, { status: 404, headers: ERROR_HEADERS });
  }

  if (endpoint === 'components') {
    const parsed = parseComponentQuery(params);
    if ('error' in parsed) return Response.json({ error: parsed.error }, { status: 400, headers: ERROR_HEADERS });
    const body = specsApiComponents(ref, parsed.value);
    return body
      ? Response.json(body, { headers: API_HEADERS })
      : Response.json({ error: 'Specs token export unavailable' }, { status: 404, headers: ERROR_HEADERS });
  }

  const body = specsApiStats(ref);
  return body
    ? Response.json(body, { headers: API_HEADERS })
    : Response.json({ error: 'Specs token export unavailable' }, { status: 404, headers: ERROR_HEADERS });
}
