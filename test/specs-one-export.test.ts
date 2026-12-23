import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { handleRequest } from '../server';
import { specsComponent, specsCoverage, specsIndex, specsList } from '../src/server/specs';
import { isComposeShown, setComposeShown, setSpecsRoot } from '../src/server/specs-tokens';

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

const COMMIT = '7871893d1a4dd41de4831028448b9c6de36b22a8';
const SHORT = COMMIT.slice(0, 7);
const COMMIT_LINK = `<a class="text-link" href="https://github.com/floor/material/commit/${COMMIT}">${SHORT}</a>`;

/** Build a self-contained export folder with shared keys across button & split-button,
 *  a material=no-value + compose=has-value tabs key, and a scroll-fields owner absent from 3.17.2.json. */
function makeFixtureExport(dir: string, overrides?: { totals?: Record<string, unknown>; compose?: Record<string, unknown> }) {
  mkdirSync(dir, { recursive: true });
  const tok = (key: string, component: string, matStatus: string, cmpStatus = 'no-value') => ({
    key, component, set: { group: 'common', name: null, component }, stateGroup: 'enabled', toggle: 'none',
    kind: 'dimension', value: '16dp', read: '2026-12-13',
    implementations: {
      material: { value: matStatus === 'match' || matStatus === 'drift-candidate' || matStatus === 'differs' ? '16px' : null, status: matStatus },
      compose: { value: cmpStatus === 'match' || cmpStatus === 'has-value' ? '16dp' : null, status: cmpStatus },
    },
  });

  // Deliberately reproduce all 4 historical mismatch shapes:
  // - shared candidate key (button + split-button)
  // - shared not-applicable key (button=match, split-button=not-applicable)
  // - tabs key with material=no-value and compose=has-value
  // - scroll-fields owner not present in 3.17.2.json
  const files: Record<string, unknown> = {
    'buttons-family.json': {
      schema: 3, family: 'buttons', read: '2026-12-13',
      measured: { material: { version: 'd'.repeat(40), date: '2026-12-01' } },
      tokens: [
        tok('md.comp.button.shared.match', 'button', 'match', 'match'),
        tok('md.comp.button.shared.cand', 'button', 'drift-candidate', 'has-value'),
        tok('md.comp.button.only.na', 'button', 'not-applicable', 'no-value'),
      ],
    },
    'split-button-family.json': {
      schema: 3, family: 'split-button', read: '2026-12-13',
      measured: { material: { version: 'd'.repeat(40), date: '2026-12-01' } },
      tokens: [
        tok('md.comp.button.shared.match', 'split-button', 'not-applicable', 'no-value'),
        tok('md.comp.button.shared.cand', 'split-button', 'drift-candidate', 'no-value'),
      ],
    },
    'tabs-family.json': {
      schema: 3, family: 'tabs', read: '2026-12-13',
      measured: { material: { version: 'd'.repeat(40), date: '2026-12-01' } },
      tokens: [
        tok('md.comp.tabs.mat-novalue-cmp-declared', 'tabs', 'no-value', 'has-value'),
        tok('md.comp.tabs.diff', 'tabs', 'differs', 'match'),
      ],
    },
    'scroll-fields-family.json': {
      schema: 3, family: 'scroll-fields', read: '2026-12-13',
      measured: { material: { version: 'd'.repeat(40), date: '2026-12-01' } },
      tokens: [
        tok('md.comp.scroll-field.height', 'scroll-fields', 'not-implemented', 'no-value'),
      ],
    },
  };

  // Distinct canary totals in totals.json prove pages read totals.json verbatim instead of recomputing.
  const totalsDoc = {
    schema: 1,
    note: 'unique md.comp.* token keys across the per-family files',
    material: { commit: COMMIT, branch: 'next' },
    generatedAt: '2026-12-13T14:26:52Z',
    totals: {
      match: 3667, candidate: 281, differs: 12, notYetMeasured: 0, notMeasurable: 87,
      notImplemented: 409, acceptedDeviation: 32, measured: 3960, denominator: 4488,
      excludedNotApplicable: 142, excludedNoValue: 51,
      ...overrides?.totals,
    },
    compose: {
      version: '1.5.0', date: '2026-11-18',
      match: 833, differs: 38, declared: 354, candidate: 0, notYetMeasured: 0,
      notMeasurable: 0, notImplemented: 0, acceptedDeviation: 0, notApplicable: 0,
      noValue: 3263, valued: 1225, denominator: 4488,
      ...overrides?.compose,
    },
  };

  const written: { name: string; sha256: string }[] = [];
  for (const [name, content] of Object.entries({ ...files, 'totals.json': totalsDoc })) {
    const text = JSON.stringify(content);
    writeFileSync(resolve(dir, name), text);
    written.push({ name, sha256: sha256(text) });
  }
  const head = {
    schema: 2,
    material: { commit: COMMIT, branch: 'next' },
    generatedAt: '2026-12-13T14:26:52Z',
    m3Snapshot: 'conformance/m3-tokens-all-components-2026-12-07.json',
    counts: {
      denominator: 4488, measured: 3960, match: 3667, candidate: 281, differs: 12,
      notYetMeasured: 0, notMeasurable: 87, notImplemented: 409, acceptedDeviation: 32,
      notApplicable: 142, noValue: 51, total: 4681,
    },
    files: written,
  };
  writeFileSync(resolve(dir, 'head.json'), JSON.stringify(head));
}

// The Overview's status table (the owner, 2026-12-16): a status's count, as its row or group line shows it.
const statusCount = (html: string, label: string): number | null => {
  const match = html.match(new RegExp(`<span(?: class="token-(?:group|row)__name")?>${label}</span><span class="specs-status__num">([\\d,]+)</span>`));
  return match?.[1] ? Number(match[1].replaceAll(',', '')) : null;
};

describe('every Specs page reads one export and agrees on all shared figures', () => {
  test('Overview, Coverage, Matrix and Component Specs tabs share totals.json figures and linked commit/date', () => {
    const root = mkdtempSync(resolve(tmpdir(), 'specs-one-export-'));
    try {
      makeFixtureExport(resolve(root, 'data/specs/m3-tokens'));
      setSpecsRoot(root);

      const sections = [
        { id: 'actions', name: 'Actions', items: [{ slug: 'button' }, { slug: 'split-button' }] },
        { id: 'navigation', name: 'Navigation', items: [{ slug: 'tabs' }] },
      ];
      const overview = specsIndex(sections).html;
      const coverage = specsCoverage().html;
      const matrix = specsList().html;
      const buttonTab = specsComponent('button')!.html;

      // 1. Every page shows the exact same linked commit and export/measurement dates (never unlabeled export-as-measured).
      // Coverage lost its cards (the owner, 2026-12-17) and names no commit; the Overview writes it under its table.
      expect(coverage).not.toContain('ddddddd');
      for (const page of [overview, matrix, buttonTab]) {
        expect(page).toContain(COMMIT_LINK);
        expect(page).toMatch(/[Ee]xported 13 December 2026 · measured 1 December 2026/);
        expect(page).not.toContain('Measured 13 December 2026');
        expect(page).not.toContain('ddddddd');
      }

      // 2. The Overview's status table reads the headline token counts verbatim from totals.json.
      for (const [label, count] of [['Total', 4488], ['Conform', 3699], ['Match', 3667], ['Accepted deviation', 32], ['Unconfirmed', 281], ['Differs', 12],
        ['Not measurable', 87], ['Not implemented', 409], ['Not applicable to material', 142], ['No value in the spec', 51]] as const) expect(statusCount(overview, label)).toBe(count);
      if (!isComposeShown()) { expect(overview).not.toContain('Compose'); expect(coverage).not.toContain('Compose'); }

      // 3. Matrix shows the exact same totals.json token figures in its masthead, and counts owned rows.
      expect(matrix).toContain('4,488 tokens');
      expect(matrix).toContain('3,667 match');
      expect(matrix).toContain('281 unconfirmed');
      expect(matrix).toContain('142 not applicable');
      expect(matrix).toContain('51 no value');
      expect(matrix).toContain('of 8 owned rows shown');
      expect(matrix).not.toContain('of 8 tokens shown');
      expect(matrix).toContain('Not applicable (2)');
      expect(matrix).toContain('Not yet confirmed (2)');
      if (isComposeShown()) {
        expect(matrix).toContain('354 not compared');
        expect(matrix).toContain('Not compared (2)');
      } else {
        expect(matrix).not.toContain('Compose');
      }

      // 4. Coverage includes scroll-fields (absent from 3.17.2.json) and counts applicable tokens only.
      expect(coverage).toContain('Scroll fields');
      // Button has 3 raw rows (1 not-applicable) -> 2 applicable M3 tokens.
      expect(coverage).toContain('<span class="component-coverage__total">2</span>');
    } finally {
      setSpecsRoot();
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('live mode reads totals.json including excludedNoValue without dropping it to zero', () => {
    const root = mkdtempSync(resolve(tmpdir(), 'specs-one-export-live-'));
    const prevPort = process.env.MD3_LIVE_RELOAD_PORT;
    const prevLive = process.env.MD3IO_SPECS_LIVE;
    try {
      makeFixtureExport(resolve(root, '.specs-live/current'), { totals: { excludedNoValue: 51 } });
      process.env.MD3_LIVE_RELOAD_PORT = '4399';
      process.env.MD3IO_SPECS_LIVE = '1';
      setSpecsRoot(root);

      const overview = specsIndex([]).html;
      const coverage = specsCoverage().html;
      const matrix = specsList().html;

      expect(statusCount(overview, 'No value in the spec')).toBe(51);
      expect(matrix).toContain('51 no value');
      expect(coverage).toMatch(/of \d+ components shown/);
      for (const page of [overview, matrix]) {
        expect(page).toContain(COMMIT_LINK);
        expect(page).toMatch(/[Ee]xported 13 December 2026 · measured 1 December 2026/);
      }
    } finally {
      setSpecsRoot();
      if (prevPort === undefined) delete process.env.MD3_LIVE_RELOAD_PORT; else process.env.MD3_LIVE_RELOAD_PORT = prevPort;
      if (prevLive === undefined) delete process.env.MD3IO_SPECS_LIVE; else process.env.MD3IO_SPECS_LIVE = prevLive;
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('committed data/specs/m3-tokens: every headline label and per-family sum matches totals.json', () => {
    const dir = resolve(import.meta.dir, '../data/specs/m3-tokens');
    const totalsJson = JSON.parse(readFileSync(resolve(dir, 'totals.json'), 'utf8')) as {
      material: { commit: string };
      generatedAt: string;
      totals: Record<string, number>;
      compose?: Record<string, number>;
      families: Record<string, Record<string, number>>;
    };
    const t = totalsJson.totals;

    // 1. Per-family totals in totals.json.families sum exactly to totals.json.totals, bucket by bucket.
    const buckets = ['match', 'candidate', 'differs', 'notYetMeasured', 'notMeasurable', 'notImplemented', 'acceptedDeviation', 'measured', 'denominator', 'excludedNotApplicable', 'excludedNoValue'] as const;
    for (const bucket of buckets) {
      const sum = Object.values(totalsJson.families).reduce((acc, fam) => acc + (fam[bucket] ?? 0), 0);
      expect(sum).toBe(t[bucket]);
    }

    const overview = specsIndex([]).html;
    const coverage = specsCoverage().html;
    const matrix = specsList().html;
    const buttonTab = specsComponent('button')!.html;
    const splitButtonTab = specsComponent('split-button')!.html;

    const num = (match: RegExpMatchArray | null, label: string, page: string) => {
      if (!match?.[1]) throw new Error(`Missing "${label}" on ${page}`);
      return Number(match[1].replaceAll(',', ''));
    };

    const readHeadline = (html: string, pageName: string, isMatrix = false) => {
      const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      return {
        tokens: num(text.match(/(?:^|\s)([\d,]+)\s+tokens\b/), 'tokens', pageName),
        match: num(text.match(/([\d,]+)\s+match\b/), 'match', pageName),
        differ: num(text.match(/([\d,]+)\s+differ\b/), 'differ', pageName),
        unconfirmed: num(text.match(/([\d,]+)\s+unconfirmed\b/), 'unconfirmed', pageName),
        notYetMeasured: t.notYetMeasured === 0 && !/\d\s+unmeasured\b/.test(text)
          ? 0
          : num(text.match(/([\d,]+)\s+unmeasured\b/), 'unmeasured', pageName),
        notMeasurable: num(text.match(/([\d,]+)\s+not measurable\b/), 'not measurable', pageName),
        notImplemented: num(text.match(/([\d,]+)\s+not implemented\b/), 'not implemented', pageName),
        accepted: num(text.match(/([\d,]+)\s+accepted\b/), 'accepted', pageName),
        notApplicable: num(text.match(/([\d,]+)\s+not applicable\b/), 'not applicable', pageName),
        noValue: num(text.match(/([\d,]+)\s+no value\b/), 'no value', pageName),
        ...(!isComposeShown() || (isMatrix && !totalsJson.compose) ? {} : { composeNotCompared: num(text.match(/([\d,]+)\s+not compared\b/), 'Compose not compared', pageName) }),
      };
    };

    const expected = {
      tokens: t.denominator,
      match: t.match,
      differ: t.differs,
      unconfirmed: t.candidate,
      notYetMeasured: t.notYetMeasured,
      notMeasurable: t.notMeasurable,
      notImplemented: t.notImplemented,
      accepted: t.acceptedDeviation,
      notApplicable: t.excludedNotApplicable,
      noValue: t.excludedNoValue,
    };

    const mat = readHeadline(matrix, 'Matrix', true);
    expect(mat).toMatchObject(expected);
    // The Overview's status table carries the same figures (Coverage has no headline since 2026-12-17).
    const ov = {
      tokens: statusCount(overview, 'Total'), match: statusCount(overview, 'Match'), differ: statusCount(overview, 'Differs'),
      unconfirmed: statusCount(overview, 'Unconfirmed'), notYetMeasured: statusCount(overview, 'Not measured yet'),
      notMeasurable: statusCount(overview, 'Not measurable'), notImplemented: statusCount(overview, 'Not implemented'),
      accepted: statusCount(overview, 'Accepted deviation'), notApplicable: statusCount(overview, 'Not applicable to material') ?? 0,
      noValue: statusCount(overview, 'No value in the spec') ?? 0,
    };
    expect(ov).toMatchObject(expected);

    // Matrix filter chips count owned rows and align with totals.json.
    expect(matrix).toContain(`Not yet confirmed (${t.candidate})`);
    if (t.notYetMeasured > 0) {
      expect(matrix).toContain(`Not yet measured (${t.notYetMeasured})`);
    } else {
      expect(matrix).not.toMatch(/Not yet measured \(\d+\)/);
    }
    expect(matrix).toContain(`Not measurable (${t.notMeasurable})`);
    expect(matrix).toContain(`Not applicable (${t.excludedNotApplicable})`);
    expect(matrix).toContain(`Not implemented (${t.notImplemented})`);

    // Split button shows its 61 owned tokens in the summary and labels its 202 shared rows "shared with Buttons".
    expect(splitButtonTab).toContain('<div class="matrix-card__figure">61</div>');
    expect(splitButtonTab).toContain('61 <span>of 61</span>');
    expect(splitButtonTab).toContain('202 shared with Buttons');
    expect(splitButtonTab).toContain('shared with Buttons');

    // All four pages carry the exact same linked commit from totals.json.
    const commitLink = `https://github.com/floor/material/commit/${totalsJson.material.commit}`;
    const shortSha = totalsJson.material.commit.slice(0, 7);
    for (const html of [overview, matrix, buttonTab, splitButtonTab]) {
      expect(html).toContain(commitLink);
      expect(html).toContain(`>${shortSha}<`);
      expect(html).toMatch(/[Ee]xported 21 December 2026/);
    }
  });

  test('when Compose is hidden (default), no Specs page contains "Compose"; flipping the option restores it', async () => {
    expect(isComposeShown()).toBe(false);
    const stripNotes = (html: string) => html.replace(/<span class="token-impl__detail">[\s\S]*?<\/span>/g, '').replace(/<dl class="matrix-detail"[\s\S]*?<\/dl>/g, '');
    for (const path of ['/core/design-tokens/', '/core/design-tokens/coverage/', '/components/button/specs/']) {
      const response = await handleRequest(new Request(`http://localhost${path}`));
      expect(response.status).toBe(200);
      expect(await response.text()).not.toContain('Compose');
    }
    for (const path of ['/core/design-tokens/reference/', '/components/select/specs/']) {
      const response = await handleRequest(new Request(`http://localhost${path}`));
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(stripNotes(html)).not.toContain('Compose');
    }
    setComposeShown(true);
    try {
      for (const html of [specsIndex([]).html, specsCoverage().html, specsList().html, specsComponent('button')!.html]) {
        expect(html).toContain('Compose Material 3');
      }
    } finally {
      setComposeShown();
    }
  });
});
