import { describe, expect, test } from 'bun:test';
import { buildTokenIndex, queryTokens } from '../src/server/specs-db';
import { componentTokens, tokenOwners, kindOf, statusOf, implementationStatus, tokenCells, isComposeShown } from '../src/server/specs-tokens';
import { specsList, specsRows } from '../src/server/specs';

const owners = tokenOwners();
const entries = owners.flatMap(component => componentTokens(component)!.tokens.map(token => ({ component, token })));
const ownedEntries = entries.filter(e => !e.token.shared);
const db = buildTokenIndex(entries);

describe('the M3 token Matrix replaces the property list when exports exist', () => {
  test('counts owned rows across all components and retains shared tokens when filtered to their component', () => {
    const shared = entries.find(e => e.token.shared)!;
    expect(shared).toBeDefined();
    const duplicate = buildTokenIndex([...entries, entries[0]!]);
    expect(queryTokens(duplicate, {}).total).toBe(ownedEntries.length);
    // All-components query returns only the canonical owner's row; component-scoped query includes the shared row.
    expect(queryTokens(db, { q: shared.token.key, limit: 1000 }).rows.filter(r => r.token.key === shared.token.key)).toHaveLength(1);
    expect(queryTokens(db, { q: shared.token.key, components: [shared.component], limit: 1000 }).rows.filter(r => r.token.key === shared.token.key)).toHaveLength(1);
    duplicate.close();
  });
  test('pages without gaps or duplicate ids and uses the exact shared cell renderers', () => {
    const first = specsRows(new URLSearchParams('limit=50'))!;
    const second = specsRows(new URLSearchParams('offset=50&limit=50'))!;
    expect(first.total).toBe(ownedEntries.length);
    expect(new Set([...first.items, ...second.items].map(r => r.id)).size).toBe(100);
    const entry = ownedEntries[0]!;
    expect(first.items[0]!.html).toBe(`<div class="token-row">${tokenCells(entry.token, componentTokens(entry.component)!.roles, true)}</div>`);
  });
  test('combines implementation statuses, kind, component, name and literal token-id search', () => {
    const entry = entries.find(r => statusOf(r.token.implementations.material?.status ?? '') === 'match')!;
    const query = { material: ['match'], compose: [statusOf(entry.token.implementations.compose?.status ?? '')], kinds: [kindOf(entry.token)], components: [entry.component], q: entry.token.key };
    const result = queryTokens(db, query);
    expect(result.rows.some(r => r.token.key === entry.token.key)).toBe(true);
    expect(result.rows.every(r => r.component === entry.component && kindOf(r.token) === query.kinds[0] && statusOf(r.token.implementations.material?.status ?? '') === 'match')).toBe(true);
    expect(queryTokens(db, { q: '%' }).total).toBe(ownedEntries.filter(r => r.token.key.includes('%')).length);
    expect(queryTokens(db, { q: 'no-such-token' }).total).toBe(0);
    expect(Object.values(result.groups).reduce((a,b) => a+b,0)).toBe(result.total);
    expect(Object.keys(result.groups)).toEqual([entry.component]);
  });
  test('missing implementation values remain explicitly filterable', () => {
    for (const id of ['material', 'compose'] as const) {
      const missing = id === 'material' ? 'not-yet-measured' : 'no-value';
      expect(queryTokens(db, { [id]: [missing] }).total).toBe(ownedEntries.filter(r => implementationStatus(r.token, id) === missing).length);
    }
  });
  test('page exposes token filters, linked groups, visible columns and the token empty state', () => {
    const { html } = specsList();
    expect(html).toContain(isComposeShown() ? 'Every M3 token of every component: its value in M3 and in each implementation.' : 'Every M3 token of every component: its value in M3 and in material.');
    for (const group of isComposeShown() ? ['material', 'compose', 'kind'] : ['material', 'kind']) expect(html).toContain(`data-group="${group}"`);
    if (!isComposeShown()) expect(html).not.toContain('data-group="compose"');
    expect(html).toContain('class="token-set matrix-component"');
    expect(html).toContain('All components');
    expect(html).toContain('class="matrix-panel token-table matrix-token-table"');
    expect(html).toContain('class="token-search matrix-search"');
    expect(html).not.toContain('<m-text-field');
    expect(html).toContain('class="token-group__icon"');
    expect(html).not.toContain('data-group="component"');
    expect(html).toContain('Scroll fields');
    expect(html).not.toContain('Scroll Fields');
    expect(html).toContain('href="/components/button/specs/"');
    expect(html).toContain('No token matches');
    expect(html).toContain(isComposeShown()
      ? 'Material Design 3</span><span data-col="material">material</span><span data-col="compose">Compose Material 3</span>'
      : 'Material Design 3</span><span data-col="material">material</span>');
    expect(html).not.toContain('matrix-facts');
    expect(html).not.toContain('Search properties');
  });
});
