// md3.io/specs/matrix (src/server/specs.ts): the search field, the filter chips (status, reference,
// aspect), each row's disclosure, and the tray that counts what the filters select and copies it as CSV.
// Without this script every row shows with its detail open.
import 'material/elements/css/card';
import 'material/elements/css/progress';
import 'material/elements/css/chips';
import 'material/elements/css/text-field';
import 'material/elements/css/icon-button';
import 'material/elements/css/button';
import 'material/elements/css/search';
import 'material/elements/css/select';
import { defineButton, defineCard, defineChips, defineIconButton, defineProgress, defineSearch, defineSelect, defineTextField } from 'material/elements';
import { createVList, data, groups, autosize, table, a11y, type TablePluginConfig, type TableMethods, type DataMethods } from 'vlist';
import { isPlaceholderItem } from 'vlist/internals';
import { registerPage, type PageLifecycle } from './page-lifecycle';
import { mountSuccessColor } from './site/success-color';

type ListRow = { id: string; group: string; html: string; csv: string[] };
type TokenApiRow = {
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
  cells: { token: string; kind: string; spec: string; material: string; compose?: string };
};
type Picked = HTMLElement & { value?: string | string[] };

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const STATUS_GROUP_LABEL: Record<string, string> = {
  match: 'Matches M3',
  declared: 'Declared, not compared',
  differs: 'Differs from M3',
  candidate: 'Generated, not yet confirmed',
  'not-yet-measured': 'Not yet measured',
  'not-measurable': 'Not measurable',
  'not-applicable': 'Not applicable',
  'accepted-deviation': 'Accepted deviation',
  'not-implemented': 'Not implemented',
  'no-value': 'No value',
  'retired-in-m3': 'Retired in M3',
};

const SORT_COLUMN_LABEL: Record<string, string> = {
  name: 'Token',
  kind: 'Kind',
  material: 'material',
  compose: 'Compose Material 3',
};

/** A row that is still loading (https://vlist.io/tutorials/placeholders, read 2026-11-29): the row's own columns, a bar
 *  where each text will be. vlist would mask the row's markup as one text, one bar as wide as the list. */
const loadingRow = (coverage: boolean, id: string, tokens = false, singleImpl = false): string => {
  const n = Number(id.replace(/\D/g, '')) || 0;
  const bar = (widths: number[], step: number) => `<span class="matrix-bar" style="width:${widths[(n * step) % widths.length]}px"></span>`;
  const name = bar([132, 176, 108, 156, 194], 1) + bar([96, 84, 124, 72], 3);
  if (tokens) return `<div class="token-row"><span class="matrix-bars">${name}</span>${(singleImpl ? ['m3', 'material'] : ['m3', 'material', 'compose']).map(() => `<span class="matrix-bars">${bar([64, 88, 104], 1)}<span class="matrix-bar matrix-bar--dot"></span></span>`).join('')}</div>`;
  if (coverage) return `<div class="matrix-row"><div class="coverage-row__name matrix-bars">${name}</div>`
    + `<div class="coverage-row__cell" data-col="kind">${bar([32, 44, 52], 2)}</div><div class="coverage-row__cell" data-col="value">${bar([28, 84, 60, 104], 1)}</div>`
    + `<div class="coverage-row__cell coverage-row__status" data-col="status"><span class="matrix-bar matrix-bar--dot"></span>${bar([64, 80], 1)}</div><div class="coverage-row__cell" data-col="detail"></div></div>`;
  const cell = (col: string, step: number) => `<div class="matrix-row__cell${col === 'material' ? ' matrix-row__material' : ''}" data-col="${col}"><span class="matrix-value">${bar([40, 56, 34, 64], step)}</span>${col === 'material' ? '' : '<span class="matrix-bar matrix-bar--dot"></span>'}</div>`;
  return `<div class="matrix-row"><div class="matrix-row__main"><div class="matrix-row__name"><span class="matrix-bars">${name}</span></div>${cell('spec', 1)}${singleImpl ? '' : cell('compose', 3)}${cell('material', 1)}</div></div>`;
};

/** The M3 token tab (/specs/matrix/): a vlist table with real column headers, sorting,
 *  component group headers, synthetic scroll, and keyboard/screen-reader a11y over /api/specs/m3/tokens/. */
function mountTokenTable(page: HTMLElement, host: HTMLElement, life: PageLifecycle): void {
  const search = page.querySelector<Picked>('.matrix-search');
  const component = page.querySelector<Picked>('.matrix-component');
  const count = page.querySelector<HTMLElement>('[data-matrix-count]');
  const sortStatus = page.querySelector<HTMLElement>('[data-matrix-sort-status]');
  const empty = page.querySelector<HTMLElement>('.matrix-empty');
  const singleImpl = page.dataset.impls === '1';
  const endpoint = host.dataset.endpoint ?? '/api/specs/m3/tokens/';

  const picked = (group: string): string[] => {
    const value = page.querySelector<Picked>(`.matrix-chips[data-group="${group}"]`)?.value;
    return (Array.isArray(value) ? value : value ? [value] : []).map(v => v.replace(`${group}:`, ''));
  };

  let typed = '';
  let sortKey: string | null = null;
  let sortOrder: 'asc' | 'desc' = 'asc';
  let groupCounts: Record<string, number> = {};
  let revealed = false;

  const query = () => {
    const params = new URLSearchParams();
    if (host.dataset.rev) params.set('rev', host.dataset.rev);
    const q = (search?.tagName === 'M-SEARCH' ? typed : String(search?.value ?? '')).trim();
    if (q) params.set('q', q);
    for (const group of ['kind', 'material', 'compose']) {
      const values = picked(group);
      if (values.length) params.set(group, values.join(','));
    }
    const selected = String(component?.value ?? 'all');
    if (selected !== 'all') params.set('component', selected);
    if (sortKey) {
      params.set('sort', sortKey);
      params.set('order', sortOrder);
    }
    return params;
  };

  const skeleton = (width: string) => `<span class="vlist-table-cell-skeleton" style="width:${width}"></span>`;
  const columns: TablePluginConfig<TokenApiRow>['columns'] = [
    {
      key: 'name',
      label: 'Token',
      sortable: true,
      width: 360,
      minWidth: 220,
      cell: row => (!row || isPlaceholderItem(row) ? skeleton('72%') : row.cells.token),
    },
    {
      key: 'kind',
      label: 'Kind',
      sortable: true,
      width: 64,
      minWidth: 56,
      maxWidth: 72,
      align: 'center',
      cell: row => (!row || isPlaceholderItem(row) ? skeleton('24px') : row.cells.kind),
    },
    {
      key: 'spec',
      label: 'Material Design 3',
      sortable: false,
      width: 196,
      minWidth: 168,
      maxWidth: 220,
      align: 'center',
      cell: row => (!row || isPlaceholderItem(row) ? skeleton('68%') : row.cells.spec),
    },
    {
      key: 'material',
      label: 'material',
      sortable: true,
      width: 210,
      minWidth: 150,
      maxWidth: 240,
      align: 'left',
      cell: row => (!row || isPlaceholderItem(row) ? skeleton('56%') : row.cells.material),
    },
    ...(!singleImpl ? [{
      key: 'compose',
      label: 'Compose Material 3',
      sortable: true,
      width: 196,
      minWidth: 150,
      maxWidth: 240,
      align: 'left' as const,
      cell: (row: TokenApiRow) => (!row || isPlaceholderItem(row) ? skeleton('56%') : (row.cells.compose ?? '')),
    }] : []),
  ];

  const groupHeaderHtml = (group: string): string => {
    const selected = String(component?.value ?? 'all');
    if (!sortKey || selected !== 'all') {
      const folder = [...page.querySelectorAll<HTMLElement>('.matrix-group-links > div')]
        .find(el => el.dataset.component === group)?.cloneNode(true) as HTMLElement | undefined;
      const badge = folder?.querySelector('.token-group__count');
      if (badge && groupCounts[group] !== undefined) badge.textContent = String(groupCounts[group]);
      return `<h2 class="matrix-group">${folder ? folder.innerHTML : escapeHtml(group)}</h2>`;
    }
    const label = sortKey === 'material' || sortKey === 'compose'
      ? (STATUS_GROUP_LABEL[group] ?? group)
      : group;
    return `<h2 class="matrix-group">${escapeHtml(label)}</h2>`;
  };

  const list = createVList<TokenApiRow>({
    container: host,
    ariaLabel: host.getAttribute('aria-label') ?? 'Specs, every M3 token',
    scroll: { mode: 'synthetic' },
    item: { height: 84, template: () => '' },
  }, [
    table<TokenApiRow>({
      columns,
      rowHeight: 84,
      headerHeight: 44,
      resizable: false,
      fillWidth: 'stretch',
      rowBorders: true,
      columnBorders: false,
    }),
    data<TokenApiRow>({
      adapter: {
        read: async ({ offset, limit, signal }) => {
          const params = query();
          params.set('offset', String(offset));
          params.set('limit', String(limit));
          const response = await fetch(`${endpoint}?${params}`, { signal });
          const body = await response.json() as {
            items: TokenApiRow[];
            total: number;
            groups?: Record<string, number>;
            statusCounts?: Record<string, number>;
          };
          if (body.groups) groupCounts = body.groups;
          for (const legend of page.querySelectorAll<HTMLElement>('[data-status-legend]')) {
            if (body.statusCounts) legend.hidden = !body.statusCounts[legend.dataset.statusLegend!];
          }
          if (count) count.textContent = body.total.toLocaleString('en');
          if (empty) empty.hidden = body.total > 0;
          if (!revealed) {
            revealed = true;
            queueMicrotask(() => { if (page.isConnected) page.classList.add('matrix--scripted'); });
          }
          return body;
        },
      },
      storage: { chunkSize: 50 },
    }),
    groups<TokenApiRow>({
      sticky: false,
      getGroupForIndex: (_index, row) => {
        if (!row || isPlaceholderItem(row)) return '';
        const selected = String(component?.value ?? 'all');
        if (!sortKey || selected !== 'all') return row.component;
        if (sortKey === 'kind') return row.kind;
        if (sortKey === 'material') return row.material.status;
        if (sortKey === 'compose') return row.compose?.status ?? 'no-value';
        return (row.name.trim()[0] ?? '#').toUpperCase();
      },
      header: { height: 56, template: groupHeaderHtml },
    }),
    a11y<TokenApiRow>(),
  ]);
  life.add(() => list.destroy());

  const tableList = list as typeof list & TableMethods<TokenApiRow> & DataMethods;
  list.on('column:sort', payload => {
    const { key, direction } = payload as { key: string; direction: 'asc' | 'desc' | null };
    sortKey = direction ? key : null;
    sortOrder = direction ?? 'asc';
    tableList.setSort(sortKey, sortOrder);
    if (sortStatus) {
      const colLabel = SORT_COLUMN_LABEL[key] ?? key;
      sortStatus.textContent = sortKey
        ? `, sorted by ${colLabel}, ${sortOrder === 'asc' ? 'ascending' : 'descending'}`
        : ', sorted by default component order';
    }
    void tableList.reload();
  });

  const apply = () => { void tableList.reload(); };
  life.events(search)?.addEventListener('input', event => { typed = (event as CustomEvent<{ value?: string }>).detail?.value ?? ''; apply(); });
  life.events(component)?.addEventListener('change', apply);
  for (const chips of page.querySelectorAll('.matrix-chips')) life.events(chips)?.addEventListener('change', apply);
}

/** A list tab as one list: vlist pages through its endpoint (the Matrix: /api/specs/rows/; Coverage:
 *  /api/specs/coverage/), a header per component; the search and the chips set the query and reload it; the tray
 *  counts the matches and copies them, fetched whole, as CSV. */
function mountList(page: HTMLElement, host: HTMLElement, life: PageLifecycle): void {
  page.classList.add('matrix--scripted');
  const search = page.querySelector<Picked>('.matrix-search');
  const component = page.querySelector<Picked>('.matrix-component');
  const count = page.querySelector<HTMLElement>('[data-matrix-count]');
  const empty = page.querySelector<HTMLElement>('.matrix-empty');
  const picked = (group: string): string[] => {
    const value = page.querySelector<Picked>(`.matrix-chips[data-group="${group}"]`)?.value;
    return (Array.isArray(value) ? value : value ? [value] : []).map(v => v.replace(`${group}:`, ''));
  };
  let typed = '';
  let groupCounts: Record<string, number> = {};
  const query = () => {
    const params = new URLSearchParams();
    if (host.dataset.rev) params.set('rev', host.dataset.rev);
    const q = (search?.tagName === 'M-SEARCH' ? typed : String(search?.value ?? '')).trim();
    if (q) params.set('q', q);
    for (const group of ['status', 'aspect', 'ref', 'kind', 'material', 'compose']) { const values = picked(group); if (values.length) params.set(group, values.join(',')); }
    const selected = String(component?.value ?? 'all');
    if (selected !== 'all') params.set('component', selected);
    return params;
  };
  const rows = async (params: URLSearchParams, signal?: AbortSignal) => {
    const response = await fetch(`${host.dataset.endpoint ?? '/api/specs/rows/'}?${params}`, { signal });
    const body = await response.json() as { items: ListRow[]; total: number; groups?: Record<string, number>; candidate?: number; statusCounts?: Record<string, number> };
    if (body.groups) groupCounts = body.groups;
    for (const legend of page.querySelectorAll<HTMLElement>('[data-status-legend]')) {
      if (body.statusCounts) legend.hidden = !body.statusCounts[legend.dataset.statusLegend!];
    }
    return body;
  };
  const coverage = page.classList.contains('matrix--coverage');
  const tokens = page.classList.contains('matrix--tokens');
  const singleImpl = page.dataset.impls === '1' || page.dataset.refs === 'spec';
  const list = createVList<ListRow>({
    container: host,
    ariaLabel: host.getAttribute('aria-label') ?? undefined,
    item: { ...(tokens ? { estimatedHeight: 72 } : { height: 56 }), template: row => !row || isPlaceholderItem(row) ? loadingRow(coverage, String(row?.id ?? ''), tokens, singleImpl) : `<div class="matrix-row">${row.html}</div>` },
  }, [
    ...(tokens ? [autosize<ListRow>()] : []),
    data<ListRow>({
      adapter: {
        read: async ({ offset, limit, signal }) => {
          const params = query(); params.set('offset', String(offset)); params.set('limit', String(limit));
          const body = await rows(params, signal);
          if (count) count.textContent = body.total.toLocaleString("en");
          if (empty) empty.hidden = body.total > 0;
          return body;
        },
      },
      storage: { chunkSize: 50 },
    }),
    groups<ListRow>({
      getGroupForIndex: (_index, row) => row?.group ?? '',
      header: { height: 56, template: group => {
        const folder = [...page.querySelectorAll<HTMLElement>('.matrix-group-links > div')].find(el => el.dataset.component === group)?.cloneNode(true) as HTMLElement | undefined;
        const count = folder?.querySelector('.token-group__count');
        if (count && groupCounts[group] !== undefined) count.textContent = String(groupCounts[group]);
        return `<h2 class="matrix-group">${tokens && folder ? folder.innerHTML : group.replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`)}</h2>`;
      } },
    }),
  ]);
  life.add(() => list.destroy());
  if (tokens) {
    let width = host.clientWidth;
    const measure = () => (list as unknown as { remeasure(): void }).remeasure();
    const resize = new ResizeObserver(() => { if (width !== host.clientWidth) { width = host.clientWidth; measure(); } });
    resize.observe(host);
    life.add(() => resize.disconnect());
    void document.fonts.ready.then(() => { if (host.isConnected) measure(); });
  }

  // One reference chosen: its column alone.
  const apply = () => { const refs = picked('ref'); page.dataset.only = refs.length === 1 ? refs[0] : ''; void (list as unknown as { reload(): Promise<void> }).reload(); };
  life.events(search)?.addEventListener('input', event => { typed = (event as CustomEvent<{ value?: string }>).detail?.value ?? ''; apply(); });
  life.events(component)?.addEventListener('change', apply);
  for (const chips of page.querySelectorAll('.matrix-chips')) life.events(chips)?.addEventListener('change', apply);

  life.events(page.querySelector('.matrix-copy'))?.addEventListener('click', async () => {
    const params = query(); params.set('limit', '2500');
    const cell = (text: string) => `"${text.replace(/"/g, '""')}"`;
    const { items } = await rows(params);
    const lines = [host.dataset.csv ?? 'component,property,aspect,vs spec,vs compose', ...items.map(r => r.csv.map(cell).join(','))];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      if (count) count.parentElement!.dataset.copied = 'true';
      life.timeout(() => { if (count) delete count.parentElement!.dataset.copied; }, 2000);
    } catch { /* the clipboard can be refused; nothing to undo */ }
  });
}

/** Component coverage is small enough to filter and sort its server-rendered rows in place. */
function mountComponentCoverage(page: HTMLElement, life: PageLifecycle): void {
  const list = page.querySelector<HTMLElement>('.component-coverage__rows')!;
  const rows = [...list.querySelectorAll<HTMLElement>('.component-coverage__row')];
  const sort = page.querySelector<Picked>('.coverage-sort')!;
  const count = page.querySelector<HTMLElement>('[data-matrix-count]')!;
  const empty = page.querySelector<HTMLElement>('.matrix-empty')!;
  let query = '';
  const selected = (id: string) => {
    const value = page.querySelector<Picked>(`[data-group="${id}"]`)?.value;
    return (Array.isArray(value) ? value : value ? [value] : []).map(value => value.replace(`${id}:`, ''));
  };
  const apply = () => {
    const filters = { material: selected('material'), compose: selected('compose') };
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    for (const row of rows) row.hidden = !words.every(word => (row.dataset.search ?? '').includes(word))
      || (['material', 'compose'] as const).some(id => filters[id].length && !filters[id].includes(row.dataset[id] ?? ''));
    const key = String(sort.value ?? 'name');
    const ordered = [...rows].sort((a,b) => (key === 'name' ? 0 : Number(b.dataset[`${key}Share`]) - Number(a.dataset[`${key}Share`])) || (a.dataset.name ?? '').localeCompare(b.dataset.name ?? ''));
    for (const row of ordered) list.append(row);
    const shown = rows.filter(row => !row.hidden).length;
    count.textContent = String(shown);
    empty.hidden = shown > 0;
  };
  life.events(page.querySelector('.coverage-search'))?.addEventListener('input', event => { query = (event as CustomEvent<{ value?: string }>).detail?.value ?? ''; apply(); });
  life.events(sort)?.addEventListener('change', apply);
  for (const chips of page.querySelectorAll('.matrix-chips')) life.events(chips)?.addEventListener('change', apply);
}

registerPage('specs', (content, life) => {
  // The index's cards and progress bars, and a component page's controls: material's elements.
  defineCard(); defineProgress(); defineChips(); defineTextField(); defineIconButton(); defineButton(); defineSearch(); defineSelect();
  mountSuccessColor(life);
  const listHost = content.querySelector<HTMLElement>('.matrix-list');
  // The Specs Overview's status table (no .matrix on that page): its button opens or closes every group.
  const status = content.querySelector<HTMLElement>('.specs-status');
  const statusUnfold = status?.querySelector<HTMLElement>('.token-unfold');
  life.events(statusUnfold)?.addEventListener('click', () => {
    const open = statusUnfold!.getAttribute('aria-pressed') !== 'true';
    statusUnfold!.setAttribute('aria-pressed', String(open));
    statusUnfold!.setAttribute('aria-label', open ? 'Close every group' : 'Open every group');
    statusUnfold!.setAttribute('icon', (open ? statusUnfold!.dataset.iconOpen : statusUnfold!.dataset.iconClosed) ?? '');
    for (const group of status!.querySelectorAll<HTMLDetailsElement>('.token-group')) group.open = open;
  });
  const page = content.querySelector<HTMLElement>('.matrix');
  if (!page) return;
  if (page.classList.contains('matrix--component-coverage')) { mountComponentCoverage(page, life); return; }
  if (listHost) {
    if (page.classList.contains('matrix--tokens')) mountTokenTable(page, listHost, life);
    else mountList(page, listHost, life);
    return;
  }
  // The M3 token table (local only, behind a flag): the set menu shows one set; the search keeps the tokens it names,
  // opening every folder while it filters.
  const tokenTable = page.querySelector<HTMLElement>('.token-table');
  if (tokenTable) {
    const sets = [...tokenTable.querySelectorAll<HTMLElement>('.token-set-body')];
    const filter = tokenTable.querySelector<HTMLElement & { text?: string }>('.token-measured');
    const syncMeasuredToggle = () => {
      const count = sets.find(set => !set.hidden)?.dataset.measuredCount;
      if (!filter || count === undefined) return;
      const text = `${count} measured`;
      const label = `Only the tokens material measures in this set (${count})`;
      filter.textContent = text;
      if ('text' in filter) filter.text = text;
      filter.setAttribute('aria-label', label);
      filter.setAttribute('title', label);
    };
    life.events(tokenTable.querySelector('.token-set'))?.addEventListener('change', event => {
      const value = (event as CustomEvent<{ value?: string }>).detail?.value ?? (event.target as HTMLElement & { value?: string }).value;
      for (const set of sets) set.hidden = set.dataset.set !== value;
      syncMeasuredToggle();
    });
    // Open or close every folder of the set shown (the owner, 2026-12-06).
    const unfold = tokenTable.querySelector<HTMLElement>('.token-unfold');
    life.events(unfold)?.addEventListener('click', () => {
      const open = unfold!.getAttribute('aria-pressed') !== 'true';
      unfold!.setAttribute('aria-pressed', String(open));
      unfold!.setAttribute('aria-label', open ? 'Close every group' : 'Open every group');
      unfold!.setAttribute('icon', (open ? unfold!.dataset.iconOpen : unfold!.dataset.iconClosed) ?? '');
      for (const group of tokenTable.querySelectorAll<HTMLDetailsElement>('.token-set-body:not([hidden]) .token-group')) group.open = open;
    });
    // The search and the filter for the tokens material measures, together; either opens every folder while it filters.
    let query = '';
    let only = false;
    const empty = tokenTable.querySelector<HTMLElement>('.token-empty');
    // The folders' own state before a filter opened them all, put back when the filter clears.
    let opened: Map<HTMLDetailsElement, boolean> | null = null;
    const apply = () => {
      for (const row of tokenTable.querySelectorAll<HTMLElement>('.token-row')) {
        row.hidden = (!!query && !(row.dataset.text ?? '').includes(query)) || (only && !row.hasAttribute('data-measured'));
      }
      // A kind's subhead goes with its rows: hidden when none of them shows.
      for (const kind of tokenTable.querySelectorAll<HTMLElement>('.token-kind')) {
        let next = kind.nextElementSibling as HTMLElement | null;
        let shown = false;
        while (next && !next.classList.contains('token-kind')) { shown ||= !next.hidden; next = next.nextElementSibling as HTMLElement | null; }
        kind.hidden = !shown;
      }
      const groups = [...tokenTable.querySelectorAll<HTMLDetailsElement>('.token-group')];
      if ((query || only) && !opened) opened = new Map(groups.map(group => [group, group.open]));
      for (const group of groups) {
        group.hidden = ![...group.querySelectorAll<HTMLElement>('.token-row')].some(row => !row.hidden);
        if (query || only) group.open = true;
        else if (opened) group.open = opened.get(group) ?? group.open;
      }
      if (!query && !only) opened = null;
      for (const legend of page.querySelectorAll<HTMLElement>('[data-status-legend]')) {
        legend.hidden = !sets.some(set => !set.hidden && [...set.querySelectorAll<HTMLElement>('.token-row:not([hidden])')].some(row => row.dataset.tokenStatuses?.split(' ').includes(legend.dataset.statusLegend!)));
      }
      if (empty) empty.hidden = sets.some(set => !set.hidden && set.querySelector('.token-group:not([hidden])'));
    };
    life.events(tokenTable.querySelector('.token-search'))?.addEventListener('input', event => {
      query = ((event as CustomEvent<{ value?: string }>).detail?.value ?? '').trim().toLowerCase();
      apply();
    });
    // The measured-only button: material's toggle button says whether it is selected.
    life.events(filter)?.addEventListener('change', event => {
      const detail = (event as CustomEvent<{ selected?: boolean }>).detail;
      only = typeof detail?.selected === 'boolean' ? detail.selected : filter!.querySelector('[aria-pressed]')?.getAttribute('aria-pressed') === 'true';
      apply();
    });
    life.events(tokenTable.querySelector('.token-set'))?.addEventListener('change', apply);
  }
  page.classList.add('matrix--scripted');
  const allRefs = (page.dataset.refs ?? 'spec compose').split(' ');
  const rows = [...page.querySelectorAll<HTMLElement>('.matrix-row')];
  const search = page.querySelector<HTMLElement & { value?: string }>('.matrix-search');
  const count = page.querySelector<HTMLElement>('[data-matrix-count]');
  const selected = (group: string): string[] => {
    const chips = page.querySelector<HTMLElement & { value?: string | string[] }>(`.matrix-chips[data-group="${group}"]`);
    const value = chips?.value;
    const values = Array.isArray(value) ? value : value ? [value] : [];
    return values.map(v => v.replace(`${group}:`, ''));
  };

  // The search bar (m-search) names its text in its input event; a text field (the list pages) holds it as value.
  let typed = '';
  const apply = () => {
    const query = (search?.tagName === 'M-SEARCH' ? typed : search?.value ?? '').trim().toLowerCase();
    const statuses = selected('status');
    const aspects = selected('aspect');
    const refs = selected('ref').length ? selected('ref') : allRefs;
    let shown = 0;
    for (const row of rows) {
      const visible = (!query || (row.dataset.text ?? '').includes(query))
        && (!aspects.length || aspects.includes(row.dataset.aspect ?? ''))
        && (!statuses.length || refs.some(ref => statuses.includes(row.dataset[ref] ?? '')));
      row.hidden = !visible;
      if (visible) shown++;
    }
    for (const section of page.querySelectorAll<HTMLElement>('.matrix-section')) {
      const any = [...section.querySelectorAll<HTMLElement>('.matrix-row')].some(row => !row.hidden);
      section.querySelector<HTMLElement>('.matrix-empty')!.hidden = any;
      section.classList.toggle('matrix-section--empty', !any);
    }
    // One reference chosen: its column alone.
    page.dataset.only = refs.length === 1 ? refs[0] : '';
    if (count) count.textContent = String(shown);
  };
  life.events(search)?.addEventListener('input', event => { typed = (event as CustomEvent<{ value?: string }>).detail?.value ?? (event.target as HTMLInputElement).value ?? ''; apply(); });
  // The filter bar: its toggle opens and closes it (styles/specs.css moves it); closed, its chips leave the tab order.
  const filterBar = page.querySelector<HTMLElement>('.matrix-filters');
  const filtersToggle = page.querySelector<HTMLElement>('.matrix-filters-toggle');
  life.events(filtersToggle)?.addEventListener('click', () => {
    const open = filterBar!.classList.toggle('matrix-filters--closed') === false;
    filterBar!.inert = !open;
    filtersToggle!.setAttribute('aria-expanded', String(open));
    filtersToggle!.toggleAttribute('selected', open);
  });

  for (const chips of page.querySelectorAll('.matrix-chips')) life.events(chips)?.addEventListener('change', apply);

  // A row's disclosure: its detail opens below it.
  life.events(page)?.addEventListener('click', event => {
    const toggle = (event.target as Element).closest<HTMLElement>('.matrix-row__toggle');
    if (!toggle) return;
    const row = toggle.closest<HTMLElement>('.matrix-row')!;
    const open = row.classList.toggle('matrix-row--open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  // The tray's copy: the rows the filters select, as CSV.
  life.events(page.querySelector('.matrix-copy'))?.addEventListener('click', async () => {
    const cell = (text: string) => `"${text.replace(/"/g, '""')}"`;
    const lines = [['component', 'property', 'aspect', ...allRefs.map(ref => `vs ${ref}`)].join(',')];
    for (const row of rows.filter(r => !r.hidden)) {
      const component = row.closest('.matrix-section')?.querySelector('h2')?.textContent ?? '';
      const property = row.querySelector('.matrix-row__anchor')?.textContent ?? '';
      lines.push([cell(component), cell(property), cell(row.dataset.aspect ?? ''), ...allRefs.map(ref => cell(row.dataset[ref] ?? ''))].join(','));
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      if (count) count.parentElement!.dataset.copied = 'true';
      life.timeout(() => { if (count) delete count.parentElement!.dataset.copied; }, 2000);
    } catch { /* the clipboard can be refused; nothing to undo */ }
  });
  apply();
});
