// md3.io/specs/matrix: material's specs with M3, property by property (FLO-1607, the owner's
// request of 2026-11-26). Laid out as the parity matrix the owner likes, from material's components in
// md3.io's design: a masthead, a summary card per browser, a caution line, a controls bar (search and
// filter chips with counts), a sticky column header, a section per component (its meters and its rows,
// each disclosing its detail).
//
// The data is material's public matrix file, schema v1 agreed with material on 2026-11-26, vendored at the
// pinned version by `bun run specs:sync` into data/specs/<version>.json. Until material tags the
// first real file, the page renders a labelled sample. Scores are derived here. The search, the chips and
// the count run in src/client/specs.ts; without scripts every row shows, details open.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { symbols } from '../shared/icons';
import type { Database } from 'bun:sqlite';
import { buildIndex, queryRows, buildTokenIndex, queryTokens } from './specs-db';
import { serverRender } from './server-render';
import { guidelinesFullName, composeFullName, referenceProse } from './specs-references';
import type { LiveHeadCounts } from './specs-live';
import { componentTokens, liveTotals, exportFingerprint, hasValues, liveHead, statusOf, tokenTable, tokenOwners, tokenCells, tokenColumns, tokenLegend, tokenTableLegend, tokenFolderLabel, tokenCoverage, uniqueApplicable, excludedKeys, dot, hasCandidates, hasTokenStatus, implementationStatus, kindOf, tokenName, tokenSets, isComposeShown, ownerLabel, type ExportProvenance, type Token } from './specs-tokens';
import { exportSummary, shortCommit, type ExportMaterialTotals, type ExportSummary } from './specs-export';
import { specsPublic } from '../shared/visibility';
import { components, isComponent } from '../shared/components';

type Status = 'match' | 'drift' | 'no-value';
/** The two references material is measured against (schema v1, revised 2026-11-26): the M3 specification on
 *  m3.material.io, and Jetpack Compose Material 3 at its pinned version. The browsers are only the method. */
type Ref = 'spec' | 'compose';
interface Row {
  id: string; property: string; aspect: string; variant?: string; state?: string;
  spec: { value: string | null; url?: string; section?: string; read?: string } | null;
  compose: { value: string | null; file?: string; symbol?: string; line?: number; url?: string } | null;
  material: { value: string; engines: Record<string, string> | null };
  status: Record<Ref, Status>;
  note?: string; issue?: string | null;
}
interface Component { id: string; name: string; properties: Row[] }
interface Matrix {
  schema: 1; sample?: boolean; material: string; commit: string; measured: string;
  references: { spec: { name: string; url: string; read: string }; compose: { name: string; version: string; commit: string; date: string; url: string } };
  method: { browsers: string[]; engines: Record<string, string>; note: string };
  components: Component[];
}

const root = resolve(import.meta.dir, '../..');
const dir = resolve(root, 'data/specs');
// A release is x.y.z; a pre-release import is x.y.z-pre@<commit> (2026-11-26), newer than x.y.z-1 and older
// than x.y.z, dropped once the tag's own file replaces it.
const semver = (v: string) => [...v.split(/[-@]/)[0]!.split('.').map(Number), v.includes('-pre') ? 0 : 1];
const newer = (a: string, b: string) => { const x = semver(a), y = semver(b); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return (y[i] ?? 0) - (x[i] ?? 0); return 0; };
/** The vendored releases, newest first: one file per material version, data/specs/<version>.json, written by
 *  `bun run specs:sync`. A tag never changes, so each is read once. */
export const specsVersions = (): string[] => readdirSync(dir).map(f => /^(\d+\.\d+\.\d+(?:-pre@[0-9a-f]{7,40})?)\.json$/.exec(f)?.[1]).filter((v): v is string => !!v).sort(newer);
const cache = new Map<string, Matrix>();
/** The list APIs' rows carry their markup, which changes with the code: the lists ask with this revision, so a
 *  browser never shows rows cached from an older server (the owner saw old glyphs, 2026-11-27). */
const LIST_REV = Date.now().toString(36);

// How much of Compose Material 3 the matrix measures (material's conformance/coverage.json, 2026-11-27): each
// component's Compose tokens, measured or not. The owner wants it beside every match count, so "254 of 362 match" is
// never read as "of everything". One file per release in data/specs/coverage/<version>.json; until a release carries
// it, main's file (main@<commit>.json, read from material's main), replaced on the tag.
interface CoverageCount { tokens: number; measured: number; unmeasured: number; notApplicable: number; coveragePercent: number | null }
type TokenStatus = 'measured' | 'unmeasured' | 'not-applicable';
interface CoverageEntry { component: string; file: string; token: string; kind: string; value: string | number | null; status: TokenStatus; rowId?: string; reason?: string }
interface Coverage { schema: 1; compose: { version: string; commit: string }; totals: CoverageCount; components: ({ component: string } & CoverageCount)[]; entries: CoverageEntry[] }
const coverageDir = resolve(dir, 'coverage');
let coverageCache: { key: string; coverage: Coverage | null } | null = null;
/** The coverage for a material version: its release's file, else main's, else none. */
export const loadCoverage = (material: string): Coverage | null => {
  if (coverageCache?.key === material) return coverageCache.coverage;
  const files = (() => { try { return readdirSync(coverageDir).filter(f => f.endsWith('.json')); } catch { return []; } })();
  const file = files.find(f => f === `${material}.json`) ?? files.find(f => f.startsWith('main@'));
  const coverage = file ? JSON.parse(readFileSync(resolve(coverageDir, file), 'utf8')) as Coverage : null;
  coverageCache = { key: material, coverage };
  return coverage;
};
const componentCoverage = (coverage: Coverage | null, id: string) => coverage?.components.find(c => c.component === id) ?? null;
const percentText = (value: number) => `${Number.isInteger(value) ? value : value.toFixed(2).replace(/0$/, '')}%`;
/** A coverage line: "Measures 189 of 2,069 Compose Material 3 1.5.0 tokens (9.15%)". */
const coverageLine = (coverage: Coverage | null, count: CoverageCount | null, className: string) => {
  if (!coverage) return '';
  const version = escape(coverage.compose.version);
  if (!count || count.coveragePercent === null) return `<p class="${className}">Coverage: Compose Material 3 ${version} has no component tokens to measure here.</p>`;
  return `<p class="${className}">Measures <strong>${count.measured.toLocaleString('en')} of ${(count.measured + count.unmeasured).toLocaleString('en')}</strong> Compose Material 3 ${version} tokens (${percentText(count.coveragePercent)})</p>`;
};
/** The matrix at a version, or the latest; the sample until a release carries the file. Null for an unknown version. */
export const loadMatrix = (version?: string | null): Matrix | null => {
  const versions = specsVersions();
  if (version && !versions.includes(version)) return null;
  const key = version ?? versions[0] ?? 'sample';
  if (!cache.has(key)) cache.set(key, JSON.parse(readFileSync(resolve(dir, `${key}.json`), 'utf8')) as Matrix);
  return cache.get(key)!;
};
const load = (): Matrix => loadMatrix()!;

const escape = (value: string): string => value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);
type Attributes = Record<string, string | number | boolean | undefined>;
const attrs = (list: Attributes) => Object.entries(list).map(([name, value]) => value === true ? ` ${name}` : value === false || value === undefined ? '' : ` ${name}="${escape(String(value))}"`).join('');
const m = (name: string, list: Attributes = {}, content = '') => `<m-${name}${attrs(list)}>${content}</m-${name}>`;

const STATUS: Record<Status, { label: string; icon: string }> = {
  match: { label: 'Matches', icon: symbols.check },
  drift: { label: 'Drift', icon: symbols.close },
  'no-value': { label: 'No value', icon: symbols.remove },
};
const REFS: Ref[] = ['spec', 'compose'];
const visibleRefs = (): Ref[] => (isComposeShown() ? REFS : ['spec']);
// The column names (the owner, 2026-12-06): Material Design 3 · Compose Material · material.
const REF: Record<Ref, string> = { spec: 'Material Design 3', compose: 'Compose Material' };
const ENGINE: Record<string, string> = { chromium: 'Chromium', webkit: 'WebKit' };
const ASPECT: Record<string, string> = { size: 'Size', spacing: 'Spacing', shape: 'Shape', colour: 'Colour', typography: 'Typography', elevation: 'Elevation', focus: 'Focus', motion: 'Motion', density: 'Density', other: 'Other' };
const date = (iso: string): string => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const tally = (rows: Row[], ref: Ref) => ({
  match: rows.filter(row => row.status[ref] === 'match').length,
  drift: rows.filter(row => row.status[ref] === 'drift').length,
  noValue: rows.filter(row => row.status[ref] === 'no-value').length,
});

const refValue = (row: Row, ref: Ref): string | null => row[ref]?.value ?? null;

const glyph = (status: Status, ref: Ref) =>
  `<span class="status-dot status-dot--${status}" role="img" aria-label="Against ${REF[ref]}: ${STATUS[status].label}" title="Against ${REF[ref]}: ${STATUS[status].label}"></span>`;

/** A component's mini meter: one tick per row, coloured by its status against one reference. */
const ticks = (rows: Row[], ref: Ref) =>
  `<span class="matrix-ticks" role="img" aria-label="Against ${REF[ref]}: ${tally(rows, ref).match} of ${rows.length} match"><span class="matrix-ticks__label">${REF[ref]}</span>${rows.map(row => `<i class="matrix-tick matrix-tick--${row.status[ref]}"></i>`).join('')}</span>`;

const percentOf = (rows: Row[], ref: Ref) => { const t = tally(rows, ref); const measured = t.match + t.drift; return measured ? Math.round((t.match / measured) * 100) : null; };
// The method note is hidden for now (the owner, 2026-11-26); only the sample's label shows, and only on the sample.
const caution = (matrix: Matrix) => matrix.sample ? `<p class="matrix-caution">${symbols.error}<span><strong>Sample data.</strong> These pages show the matrix's shape with a few rows; material's measured file replaces it.</span></p>` : '';
// The live export shows without a banner (the owner, 2026-12-09).
const liveBanner = (): string => '';
const summaryCards = (rows: Row[], coverage = '') => `${coverage}<div class="matrix-summary">${visibleRefs().map(ref => {
  const t = tally(rows, ref);
  const measured = t.match + t.drift;
  const percent = measured ? Math.round((t.match / measured) * 100) : 100;
  return m('card', { variant: 'filled', class: 'matrix-card' },
    // The share as a wavy circular indicator beside the counts, its percentage inside (the owner, 2026-12-05).
    `<div class="matrix-card__body"><div class="matrix-card__text"><p class="matrix-card__browser">vs ${REF[ref]}</p><p class="matrix-card__score"><strong>${t.match} of ${measured}</strong> match</p>`
    + `<p class="matrix-card__rest">${t.drift} drift · ${t.noValue} with no ${ref === 'spec' ? 'guidelines' : 'Compose Material 3'} value</p></div>`
    + m('progress', { variant: 'circular', shape: 'wavy', 'show-label': true, size: 48, value: percent, max: 100, 'aria-label': `Against ${REF[ref]}: ${percent}% match` }) + '</div>');
}).join('')}</div>`;
// A component's cards (the owner, 2026-12-06): Material Design 3 is the reference; material and Compose Material 3 are
// two of its implementations, each card with its version and its matches.
// The Flutter release the conformance export reads (its Material 3 token defaults).
const FLUTTER_VERSION = '3.50.2';
const FLUTTER_SHOWN = false;

const FULL_SHA_RE = /^[0-9a-f]{40}$/i;
/** Shared provenance formatting for Overview, Coverage, Matrix, and component Specs tabs. */
function materialProvenance(provenance: ExportProvenance | undefined, measured: { version: string; date: string } | null, fallbackVersion: string, fallbackDate: string): { title: string; subtitle: string; inline: string } {
  const commit = provenance?.commit || (measured?.version && FULL_SHA_RE.test(measured.version) ? measured.version : undefined);
  const shortSha = commit ? shortCommit(commit) : undefined;
  const commitLink = commit && shortSha ? `<a class="text-link" href="https://github.com/floor/material/commit/${escape(commit)}">${escape(shortSha)}</a>` : undefined;
  const version = provenance?.materialVersion;
  const exportIso = provenance?.generatedAt?.slice(0, 10);
  const measuredIso = measured?.date;
  const dateLabel = exportIso
    ? `Exported ${date(exportIso)}${measuredIso && measuredIso !== exportIso ? ` · measured ${date(measuredIso)}` : ''}`
    : `Measured ${date(measuredIso ?? fallbackDate)}`;
  if (version) {
    const title = `material ${escape(version)}`;
    const subtitle = commitLink ? `${dateLabel} · ${commitLink}` : dateLabel;
    const inline = commitLink ? `${title} (${commitLink}) · ${dateLabel}` : `${title} · ${dateLabel}`;
    return { title, subtitle, inline };
  }
  const ref = commitLink ?? escape(shortCommit(measured?.version || fallbackVersion));
  return { title: `material ${ref}`, subtitle: dateLabel, inline: `material ${ref} · ${dateLabel}` };
}

export const implementationCards = (matrix: Matrix, rows: Row[], count: CoverageCount | null, m3?: { count: number; read: string; tokens: Token[]; measured: { version: string; date: string } | null; headline?: LiveHeadCounts | null; summary?: ExportSummary | null; provenance?: ExportProvenance; sharedNote?: string; overview?: boolean }, flutter = false) => {
  // Each card as the components overview's (the owner, 2026-12-06): its media on top (the figure, what it counts, its
  // facts, and the share ring), then its name and date in the card's body.
  const card = (name: string, date: string, figure: string, caption: string, facts: string[], progress = '') => m('card', { variant: 'filled', class: `component-card matrix-component-card matrix-impl-card${figure === 'Not compared yet' ? ' matrix-impl-card--uncompared' : ''}` },
    `<div class="matrix-impl-layout"><div class="catalog-visual matrix-impl-media"><div class="matrix-card__numbers">`
    + `<div class="matrix-card__figure">${figure}</div>${caption ? `<div class="matrix-card__caption">${caption}</div>` : ''}`
    + (facts.length ? `<ul class="matrix-card__meta">${facts.map(line => line.startsWith('<span>') ? `<li class="matrix-card__col">${line}</li>` : `<li>${line}</li>`).join('')}</ul>` : '') + `</div>${progress}</div>`
    + `<div class="component-card__body"><h3>${name}</h3>${date ? `<p>${date}</p>` : ''}</div></div>`);
  const meter = (percent: number, label: string) => m('progress', { variant: 'circular', shape: 'wavy', 'show-label': true, size: 48, value: percent, max: 100, 'aria-label': `${label}: ${percent}% match` });
  const score = (ref: Ref) => { const t = tally(rows, ref); const measured = t.match + t.drift; return { ...t, measured, percent: measured ? Math.round((t.match / measured) * 100) : 100 }; };
  const spec = score('spec'), compose = score('compose');
  const withValue = rows.length - spec.noValue;
  // With the M3 tokens: headline pages read totals.json directly; component tabs count their own tokens.
  if (m3) {
    const tallyOf = (id: string) => tokenCoverage(m3.tokens, id);
    const exportTotals = m3.summary?.material;
    const head = m3.headline;
    const materialTally = (): ReturnType<typeof tallyOf> => {
      if (exportTotals) {
        return {
          statuses: [], match: exportTotals.match, differs: exportTotals.differs, declared: 0,
          candidate: exportTotals.candidate, notYetMeasured: exportTotals.notYetMeasured,
          notMeasurable: exportTotals.notMeasurable, notApplicable: exportTotals.notApplicable,
          noValue: exportTotals.noValue, retiredInM3: 0, acceptedDeviation: exportTotals.acceptedDeviation,
          notImplemented: exportTotals.notImplemented, valued: exportTotals.measured,
          accounted: exportTotals.measured + exportTotals.acceptedDeviation,
          total: exportTotals.denominator, rawTotal: exportTotals.denominator + exportTotals.notApplicable + exportTotals.noValue,
          share: exportTotals.denominator ? Math.round(100 * exportTotals.measured / exportTotals.denominator) : 0,
          state: exportTotals.measured === 0 ? 'none' : exportTotals.measured === exportTotals.denominator ? 'full' : 'partial',
        };
      }
      const own = { ...tokenCoverage(uniqueApplicable(m3.tokens, 'material'), 'material'), ...excludedKeys(m3.tokens) };
      if (!head) return own;
      const acceptedDeviation = head.acceptedDeviation ?? 0;
      const noValue = head.noValue ?? own.noValue;
      return { ...own, noValue, match: head.match, differs: head.differs, candidate: head.candidate, notYetMeasured: head.notYetMeasured, notMeasurable: head.notMeasurable,
        notApplicable: head.notApplicable, acceptedDeviation, notImplemented: head.notImplemented, valued: head.measured, accounted: head.measured + acceptedDeviation,
        total: head.denominator, share: head.denominator ? Math.round(100 * head.measured / head.denominator) : 0 };
    };
    const composeTally = (): ReturnType<typeof tallyOf> => {
      const c = m3.summary?.compose;
      if (c) {
        return {
          statuses: [], match: c.match, differs: c.differs, declared: c.declared, candidate: c.candidate,
          notYetMeasured: c.notYetMeasured, notMeasurable: c.notMeasurable, notApplicable: c.notApplicable,
          noValue: 0, retiredInM3: 0, acceptedDeviation: c.acceptedDeviation, notImplemented: c.notImplemented,
          valued: c.valued, accounted: c.valued + c.acceptedDeviation, total: c.denominator, rawTotal: c.denominator,
          share: c.denominator ? Math.round(100 * c.valued / c.denominator) : 0,
          state: c.valued === 0 ? 'none' : c.valued === c.denominator ? 'full' : 'partial',
        };
      }
      return tokenCoverage(uniqueApplicable(m3.tokens, 'compose'), 'compose');
    };
    // Conformance leads (the owner, 2026-12-13, component Specs summary): matches plus accepted deviations
    // over applicable M3 tokens; measured/declared coverage remains a separate secondary count.
    const covered = (verb: 'measured' | 'declared', t: ReturnType<typeof tallyOf>, label: string): readonly [string, string, string[], string] => {
      const conforming = t.match + t.acceptedDeviation;
      const share = t.total ? Math.round(100 * conforming / t.total) : 0;
      const off = 'differ';
      const n = (x: number) => x.toLocaleString('en');
      // Two short columns (the owner, 2026-12-09): what was measured, then what was not, one count per line, so the
      // three cards keep one size.
      const column = (parts: (string | false)[]) => parts.filter(Boolean).map(part => `<span>${part}</span>`).join('');
      const valuedCol = column([`${n(t.match)} match`, `${n(t.differs)} ${off}`, t.declared > 0 && `${n(t.declared)} not compared`, t.candidate > 0 && `${dot('candidate')} ${n(t.candidate)} unconfirmed`]);
      const otherCol = column([t.notYetMeasured > 0 && `${n(t.notYetMeasured)} un${verb}`, t.notMeasurable > 0 && `${n(t.notMeasurable)} not measurable`,
        t.retiredInM3 > 0 && `${n(t.retiredInM3)} retired in M3`, t.notApplicable > 0 && `${n(t.notApplicable)} not applicable`, t.noValue > 0 && `${n(t.noValue)} no value`, t.acceptedDeviation > 0 && `${n(t.acceptedDeviation)} accepted`, t.notImplemented > 0 && `${n(t.notImplemented)} not implemented`]);
      const facts = [...(t.valued ? [valuedCol] : []), ...(otherCol ? [otherCol] : [])];
      if (!t.valued) {
        const emptyFacts = facts.length ? facts : ['The export carries no values for this component.'];
        return ['Not compared yet', '', emptyFacts, ''] as const;
      }
      return [`${n(conforming)} <span>of ${n(t.total)}</span>`, `${n(t.valued)} ${verb}`, facts,
        m('progress', { variant: 'circular', shape: 'wavy', 'show-label': true, size: 48, value: share, max: 100, 'aria-label': `${label}: ${share}% conform, ${n(conforming)} of ${n(t.total)} M3 tokens match or have an accepted deviation` })] as const;
    };
    const showCompose = isComposeShown();
    const sets = tokenSets(m3.tokens).length;
    const reference = materialTally();
    const ours = covered('measured', reference, 'material against Material Design 3');
    const theirs = showCompose ? covered('declared', composeTally(), 'Compose Material 3 against Material Design 3') : null;
    const effectiveProvenance: ExportProvenance | undefined = m3.summary?.meta
      ? { commit: m3.summary.meta.commit ?? m3.provenance?.commit, materialVersion: m3.summary.meta.version !== undefined ? m3.summary.meta.version : m3.provenance?.materialVersion, generatedAt: m3.summary.meta.generatedAt ?? m3.provenance?.generatedAt }
      : m3.provenance;
    const matProv = materialProvenance(effectiveProvenance, m3.measured, matrix.material, matrix.measured);
    const composeVersion = m3.summary?.compose?.version ?? matrix.references.compose.version;
    const composeDate = m3.summary?.compose?.date ?? matrix.references.compose.date;
    const twoCards = !showCompose && !flutter;
    // The Specs Overview (the owner, 2026-12-16): no cards; a short introduction and one table whose groups add up
    // to the applicable total. Tokens with no M3 value and tokens outside material's scope are noted under it.
    if (m3.overview) {
      const t = reference, n = (x: number) => x.toLocaleString('en');
      const share = (x: number) => !t.total ? '–' : x > 0 && 100 * x / t.total < 0.1 ? '&lt;0.1%' : `${(100 * x / t.total).toFixed(1).replace(/\.0$/, '')}%`;
      const conforming = t.match + t.acceptedDeviation;
      const groups: { label: string; rows: [string, number][] }[] = [
        { label: 'Conform', rows: [['Match', t.match], ['Accepted deviation', t.acceptedDeviation]] },
        { label: 'Not conforming yet', rows: [['Differs', t.differs], ['Unconfirmed', t.candidate], ['Not implemented', t.notImplemented]] },
        { label: 'Not measured', rows: [['Not measured yet', t.notYetMeasured], ['Not measurable', t.notMeasurable]] },
      ];
      // The component Specs table (the owner, 2026-12-16): one outlined panel, a column head, and a folder per group
      // that opens and closes, its total and share on its summary line.
      const cells = (count: number) => `<span class="specs-status__num">${n(count)}</span><span class="specs-status__num">${share(count)}</span>`;
      const body = groups.map(group => {
        const subtotal = group.rows.reduce((sum, [, count]) => sum + count, 0);
        return `<details class="token-group"><summary><span class="token-group__name">${group.label}</span>${cells(subtotal)}${symbols.expandMore}</summary>`
          + `<ul class="token-rows">${group.rows.map(([label, count]) => `<li class="token-row"><span class="token-row__name">${label}</span>${cells(count)}</li>`).join('')}</ul></details>`;
      }).join('');
      const percent = t.total ? Math.round(100 * conforming / t.total) : 0;
      const outside = ([['Not applicable to material', t.notApplicable], ['No value in the spec', t.noValue]] as [string, number][]).filter(([, count]) => count > 0);
      return `<section class="specs-overview" id="specs-overview" aria-label="Overview">`
        + `<div class="specs-overview__intro">${m('progress', { variant: 'circular', shape: 'wavy', 'show-label': true, size: 72, value: percent, max: 100, 'aria-label': `material against Material Design 3: ${percent}% conform` })}`
        + `<p>Every Material Design 3 token is compared with the value material gives it. A token conforms when material's value matches the spec, or when it differs on purpose and the difference is documented as accepted. Tokens that don't apply to material, or that have no value in the spec, are left out of the total.</p></div>`
        + `<div class="matrix-panel token-table specs-status"><div class="token-colhead"><span>Status</span><span>Tokens</span><span>Share</span>${m('icon-button', { icon: symbols.unfoldMore, 'aria-label': 'Open every group', 'aria-pressed': 'false', class: 'token-unfold', 'data-icon-open': symbols.unfoldLess, 'data-icon-closed': symbols.unfoldMore })}</div>`
        + body + `<div class="specs-status__total"><span>Total</span>${cells(t.total)}</div>`
        // Outside the total (the owner, 2026-12-16: inside the table): M3 tokens that don't apply or have no value.
        + (outside.length ? `<details class="token-group specs-status__outside"><summary><span class="token-group__name">Not counted</span><span class="specs-status__num">${n(outside.reduce((sum, [, count]) => sum + count, 0))}</span><span class="specs-status__num"></span>${symbols.expandMore}</summary>`
          + `<ul class="token-rows">${outside.map(([label, count]) => `<li class="token-row"><span class="token-row__name">${label}</span><span class="specs-status__num">${n(count)}</span><span class="specs-status__num"></span></li>`).join('')}</ul></details>` : '')
        + `</div>`
        + `<p class="specs-overview__dates"><strong>${matProv.title}</strong>, ${matProv.subtitle.charAt(0).toLowerCase()}${matProv.subtitle.slice(1)} · Material Design 3 spec, updated ${date(m3.read)}</p>`
        + `</section>`;
    }
    return `<div class="matrix-summary${twoCards ? ' matrix-summary--two' : ''}">`
      + card('Material Design 3', '', reference.total.toLocaleString('en'), 'tokens', [`${sets} token ${sets === 1 ? 'set' : 'sets'}`, `M3 spec updated ${date(m3.read)}`, ...(reference.notApplicable ? [`${reference.notApplicable.toLocaleString('en')} not applicable to material, outside its coverage`] : []), ...(m3.sharedNote ? [m3.sharedNote] : [])])
      + card(matProv.title, matProv.subtitle, ...ours)
      + (theirs ? card(`Compose Material 3 ${escape(composeVersion)}`, `Released ${date(composeDate)}`, ...theirs) : '')
      + (flutter ? card(`Flutter ${FLUTTER_VERSION}`, 'Its Material 3 defaults', ...covered('declared', tallyOf('flutter'), 'Flutter against Material Design 3')) : '')
      + `</div>`;
  }
  const showCompose = isComposeShown();
  return `<div class="matrix-summary${showCompose ? '' : ' matrix-summary--two'}">`
    + card('Material Design 3', `Updated ${date(matrix.references.spec.read)}`, String(withValue), 'tokens', [])
    + card(`material ${escape(matrix.material)}`, `Measured ${date(matrix.measured)}`, `${spec.match} <span>of ${spec.measured}</span>`, 'tokens match', [`${spec.drift} drift`],
      meter(spec.percent, 'material against Material Design 3'))
    + (showCompose ? card(`Compose Material 3 ${escape(matrix.references.compose.version)}`, `Released ${date(matrix.references.compose.date)}`,
      `${compose.match} <span>of ${compose.measured}</span>`, 'tokens match material',
      [`${compose.drift} drift · ${compose.noValue} with no value`, ...(count && count.coveragePercent !== null ? [`${count.measured} of ${count.measured + count.unmeasured} of its tokens measured`] : [])],
      meter(compose.percent, 'material against Compose Material 3')) : '')
    + `</div>`;
};
const facts = (matrix: Matrix, rows: Row[], components: number) => {
  const fact = (term: string, value: string, note: string) => `<div><dt>${term}</dt><dd>${value}<span class="matrix-muted">${note}</span></dd></div>`;
  return `<dl class="matrix-facts">`
    + fact('Guidelines', `<a class="text-link" href="${escape(matrix.references.spec.url)}">Material Design 3</a>`, `read ${date(matrix.references.spec.read)}`)
    + (isComposeShown() ? fact('Compose Material', `<a class="text-link" href="${escape(matrix.references.compose.url)}">${escape(composeFullName)}</a>`, `${escape(matrix.references.compose.version)} · ${date(matrix.references.compose.date)}`) : '')
    + fact('material', escape(matrix.material), `measured ${date(matrix.measured)}`)
    + fact('Properties', String(rows.length), components > 1 ? `in ${components} components${matrix.components.some(c => c.id === 'bottom-app-bar') ? ', the bottom app bar under Toolbar' : ''}` : 'in this component')
    + `</dl>`;
};

const LEGEND = `<div class="matrix-legend"><p>In each strip, one mark per property:</p><ul>${([['match', 'matches the reference'], ['drift', 'drifts from it'], ['no-value', 'the reference gives no value']] as const).map(([status, text]) => `<li><i class="matrix-tick matrix-tick--${status}"></i>${text}</li>`).join('')}</ul></div>`;

const STRIP_STATUSES = [
  { status: 'match', mark: 'match', label: 'Matches M3' },
  { status: 'declared', mark: 'declared', label: 'Declared, not compared' },
  { status: 'differs', mark: 'drift', label: 'Differs from M3' },
  { status: 'candidate', mark: 'candidate', label: 'Generated, not yet confirmed' },
  { status: 'not-yet-measured', mark: 'not-yet-measured', label: 'Not yet measured' },
  { status: 'not-measurable', mark: 'not-measurable', label: 'Not measurable' },
  { status: 'not-applicable', mark: 'not-applicable', label: 'Not applicable' },
  { status: 'no-value', mark: 'no-value', label: 'Not declared' },
] as const;
const stripMark = (status: string) => `<i class="matrix-tick matrix-tick--${STRIP_STATUSES.find(entry => entry.status === status)?.mark ?? 'no-value'}" aria-hidden="true"></i>`;
const M3_LEGEND = (tokens: Token[]) => {
  const shown = STRIP_STATUSES.filter(entry => hasTokenStatus(tokens, entry.status));
  return shown.length ? `<div class="matrix-legend"><p>In each strip, one mark per M3 token:</p><ul>${shown.map(entry => `<li>${stripMark(entry.status)}${entry.label}</li>`).join('')}</ul></div>` : '';
};

/** A card's coverage: "6 of 63 Compose Material tokens measured". */
const cardCoverage = (count: CoverageCount | null) => count && count.coveragePercent !== null
  ? `<p class="matrix-coverage matrix-coverage--card">${count.measured} of ${count.measured + count.unmeasured} Compose Material tokens measured</p>` : '';

/** A card's strip: one mark per property, the matches first, then the drifts, then the properties with no value. */
const ORDER: Status[] = ['match', 'drift', 'no-value'];
const strip = (rows: Row[], ref: Ref) =>
  `<span class="matrix-strip" style="--marks:${rows.length}" role="img" aria-label="Against ${REF[ref]}: ${tally(rows, ref).match} of ${rows.length} match">${[...rows].sort((a, b) => ORDER.indexOf(a.status[ref]) - ORDER.indexOf(b.status[ref])).map(row => `<i class="matrix-tick matrix-tick--${row.status[ref]}"></i>`).join('')}</span>`;

/** The matrix's index, as the Components page: the hero, then a card per component in its category, its
 *  stage the component's scores against each reference. */
function familyCoverage(family: ExportMaterialTotals, ownedTokens: Token[]) {
  const statuses = ownedTokens.map(t => implementationStatus(t, 'material'));
  return {
    statuses,
    match: family.match,
    differs: family.differs,
    declared: 0,
    candidate: family.candidate,
    notYetMeasured: family.notYetMeasured,
    notMeasurable: family.notMeasurable,
    notApplicable: family.notApplicable,
    noValue: family.noValue,
    retiredInM3: 0,
    acceptedDeviation: family.acceptedDeviation,
    notImplemented: family.notImplemented,
    valued: family.measured,
    accounted: family.measured + family.acceptedDeviation,
    total: family.denominator,
    rawTotal: family.denominator + family.notApplicable + family.noValue,
    share: family.denominator ? Math.round(100 * family.measured / family.denominator) : 0,
    state: (family.measured === 0 ? 'none' : family.measured === family.denominator ? 'full' : 'partial') as 'none' | 'full' | 'partial',
  };
}

/** The Overview and Coverage use the same component set and per-component figures from totals.json.families. */
export function componentTokenCoverage() {
  const names = new Map(load().components.map(component => [component.id, component.name]));
  const summary = exportSummary();
  return tokenOwners().flatMap(id => {
    const own = componentTokens(id);
    if (!own) return [];
    const name = names.get(id) ?? (isComponent(id) ? components[id].name : id.charAt(0).toUpperCase() + id.slice(1).replaceAll('-', ' '));
    const href = names.has(id) || isComponent(id) ? `/components/${id}/specs/` : null;
    const owned = own.tokens.filter(t => !t.shared);
    const family = summary?.families?.[id];
    const material = family ? familyCoverage(family, owned) : tokenCoverage(owned, 'material');
    return [{ id, name, href, own, owned, material, compose: tokenCoverage(owned, 'compose') }];
  });
}

function overviewTokenData(figures: ReturnType<typeof componentTokenCoverage>) {
  // Ownership is part of a token's identity: the same key can have different values on two components.
  const tokens = figures.flatMap(({ own }) => own.tokens);
  let read = '', measured: { version: string; date: string } | null = null;
  for (const { own } of figures) {
    if (own.read > read) read = own.read;
    if (own.measured && (!measured || own.measured.date > measured.date)) measured = own.measured;
  }
  const provenance = figures.map(f => f.own.provenance).sort((a, b) => (b.generatedAt ?? '').localeCompare(a.generatedAt ?? ''))[0];
  return { count: tokenCoverage(tokens, 'material').total, read, tokens, measured, provenance };
}

// The Specs Overview's Methodology (the owner, 2026-12-16: "explain how we are doing, the mechanism of the
// conformance, the CI ... in multiple sections"). Every sentence comes from material's own conformance sources:
// conformance/README.md, conformance/matrix-design.md, conformance/drift-confirmations/, scripts/conformance/
// reference-resolver.ts and .github/workflows/conformance-export.yml (read 2026-12-17).
const methodology = () => {
  const sub = (id: string, title: string, body: string) => `<h3 id="specs-method-${id}">${title}</h3>${body}`;
  const status = (name: string, text: string) => `<li><strong>${name}.</strong> ${text}</li>`;
  return `<section class="specs-prose" aria-labelledby="specs-methodology"><h2 id="specs-methodology">Methodology</h2>`
    + `<p>material is checked against Material Design 3 token by token. A machine measures the built library in real browsers, compares each value with the M3 token, and records the result. Nothing on this page is typed in by hand.</p>`
    + sub('sources', 'Sources', `<ul>`
      + `<li><strong>Material Design 3 tokens:</strong> the token values of the M3 design system, as the <a href="https://m3.material.io/components" rel="noopener">Material Design 3 spec pages</a> publish them. Each token keeps the spec page it comes from and the date it was read; the snapshot is pinned with a SHA-256 checksum, so a run can’t silently use other values. Measurements follow the default web and mobile context, not the XR token sets.</li>`
      + `<li><strong>The M3 spec pages:</strong> where the snapshot has no value, a value read on the published spec page fills the gap, recorded with its section and the date it was read.</li>`
      + (isComposeShown() ? `<li><strong>Compose Material 3:</strong> Google’s Android implementation, version 1.5.0, is pinned as a second reference. Its token files come from the published source package, each checked against its SHA-256. This page compares with M3 only.</li>` : '')
      + `<li><strong>material:</strong> the built package, at the commit named under the table.</li>`
      + `<li><strong>The records:</strong> every measurement is committed, one file per component, in the <a href="https://github.com/floor/material/tree/next/conformance" rel="noopener">conformance folder</a> of material’s public repository, and each release tag carries them.</li>`
      + `</ul>`)
    + sub('measure', 'How material is measured', `<ul>`
      + `<li>The library is built first; every measurement reads the built package, the one you install.</li>`
      + `<li>Each component is mounted in Chromium and WebKit. Both engines measure every value, and a token matches only when both agree with M3.</li>`
      + `<li>Lengths are read in CSS pixels to 0.01&nbsp;px. Colours are recorded as theme roles, checked in three themes: baseline light, baseline dark and a theme generated from another seed colour.</li>`
      + `<li>Typography, corners and elevation are checked in both engines, in all three themes and at density −2. A corner is also checked by changing the shape tokens, to prove which role it follows.</li>`
      + `<li>Measurements run left to right. Firefox and right-to-left checks are kept as separate evidence.</li>`
      + `</ul>`)
    + sub('statuses', 'What each status means', `<ul>`
      + status('Match', 'the value measured in both engines is the M3 value.')
      + status('Accepted deviation', 'material differs on purpose, under a written ruling. For example, M3 replaced the surface-tint overlay with the surface-container roles, which material paints directly, so no tint layer is painted. These tokens stay in the total.')
      + status('Differs', 'the measured value is not the M3 value, and a hand check has confirmed the difference is real. Each one is linked to the issue that tracks it.')
      + status('Unconfirmed', 'the comparison found a difference that no one has checked by hand yet.')
      + status('Not implemented', 'material lacks the variant or the API the token styles. Each one is tracked by a single issue.')
      + status('Not measured yet', 'the token has no measurement yet.')
      + status('Not measurable', 'a browser can’t read the value: motion, haptics, Android-only behaviour, or behaviour rather than style.')
      + status('Not applicable', 'the token doesn’t apply to material, for a recorded reason. It is outside the total.')
      + status('No value', 'the M3 reference gives the token no value. It is outside the total.')
      + `</ul><p>The share is the conforming tokens, match and accepted deviation, over every counted token.</p>`)
    // How the conformance teams work (2026-12-17), checked against material's public
    // GOVERNANCE.md, CONTRIBUTING.md ("Conformance drift", "Issue triage"), .github/workflows/ci.yml and
    // conformance/drift-confirmations/.
    + sub('teams', 'How the conformance teams work', `<p>material is maintained in the open by teams of AI agents from different labs, with the project owner settling what they can’t agree on (<a href="https://github.com/floor/material/blob/next/GOVERNANCE.md" rel="noopener">governance</a>).</p><ul>`
      + `<li><strong>Measure.</strong> Each component has a browser fixture that renders every case it supports (variant, size, state, density, zoom, colour scheme, direction) and records each measured value as one row.</li>`
      + `<li><strong>Reproduce.</strong> Before work starts on a reported difference, a maintainer reproduces it on the current code with a failing test or a browser measurement, and records it on the issue as confirmed or not reproduced.</li>`
      + `<li><strong>Confirm.</strong> A difference the comparison finds counts as one only after a hand check. Confirmed differences are listed per component, each with its issue, and the row stays in the matrix until it’s fixed.</li>`
      + `<li><strong>Track.</strong> Each difference becomes an issue with its measurement and the command that produced it, labelled by kind: ${isComposeShown() ? 'differs from M3, differs from Compose, differs from both, the references disagree' : 'differs from the reference, the references disagree'}, a deliberate deviation, or a missing API.</li>`
      + `<li><strong>Rule.</strong> A difference kept on purpose is an accepted deviation, ruled by the project owner and recorded with its reason. For example, the modal date picker stays 568&nbsp;dp tall rather than M3’s 524&nbsp;dp so its six rows keep 48&nbsp;dp touch targets.</li>`
      + `<li><strong>Review.</strong> Every change, and every release candidate, is reviewed by an agent from a different lab than its author; changes to shared core code need two labs.</li>`
      + `</ul>`)
    + sub('records', 'How the results are kept honest', `<ul>`
      + `<li>Every component has its own record file. Each record carries two SHA-256 digests: one over everything that can change the result (the component’s source and its dependencies, its test fixture, the spec values it uses), and one over the measurements themselves.</li>`
      + `<li>When a source file changes, every record that depends on it must be measured again. A record that no longer matches its inputs fails the check.</li>`
      + `<li>Row IDs stay stable from one release to the next. Removing one needs an explicit entry in the release’s removal list.</li>`
      + `</ul>`)
    + sub('ci', 'Continuous integration', `<ul>`
      + `<li><strong>On every pull request,</strong> CI builds the proposed merge, measures the changed records again in Chromium and WebKit, checks their references, and runs each affected component’s tests.</li>`
      + `<li><strong>Every night,</strong> CI builds one pinned revision of the next branch, verifies every record, and generates the whole matrix twice, independently. Both runs must match each other and the published records byte for byte.</li>`
      + `<li><strong>On every merge into next,</strong> CI exports the results for this site and verifies the totals. This page reads that export; the dates under the table name the commit it measured and when.</li>`
      + `</ul>`)
    + sub('browse', 'Browse the results', `<p>Every token, with its M3 value and material’s, is in the <a href="/specs/matrix/">Matrix</a>. The <a href="/specs/coverage/">Coverage</a> tab counts what is measured, component by component, and each component’s page has a Specs tab with its own tokens.</p>`)
    + `</section>`;
};

export function specsIndex(sections: { id: string; name: string; items: { slug: string }[] }[]): { html: string; toc?: { id: string; title: string }[] } {
  const matrix = load();
  const byId = new Map(matrix.components.map(component => [component.id, component]));
  const rows = matrix.components.flatMap(component => component.properties);
  // One token per component/key pair, with not-applicable values outside coverage denominators.
  const figures = componentTokenCoverage();
  const byComponent = new Map(figures.map(figure => [figure.id, figure]));
  const m3Of = new Map(figures.map(figure => [figure.id, figure.own]));
  const { count, read, tokens: allTokens, measured, provenance } = overviewTokenData(figures);
  const RANK = (s: string) => ['match', 'declared', 'differs', 'candidate'].indexOf(s) + 1 || 5;
  const showCompose = isComposeShown();
  const stageImpls = showCompose
    ? ([['material', 'material', 'measured', 'differ'], ['compose', 'Compose Material 3', 'declared', 'differ']] as const)
    : ([['material', 'material', 'measured', 'differ']] as const);
  // A component's stage: material measured (and Compose declared when shown), out of its M3 tokens, a mark per token.
  const m3Stage = (figure: ReturnType<typeof componentTokenCoverage>[number]) => `<div slot="media" class="matrix-stage">${stageImpls.map(([id, label, verb, off]) => {
    const { statuses, match, differs, declared, candidate, valued, total, notApplicable, share } = figure[id];
    const marks = [...statuses].sort((a, b) => RANK(a) - RANK(b))
      .map(stripMark).join('');
    return `<div class="matrix-stage__ref"><span class="matrix-stage__label">${label}<span class="matrix-stage__count">${valued} of ${total} ${verb}${differs ? ` · ${differs} ${off}` : ''}${declared ? ` · ${declared} not compared` : ''}${candidate ? ` · ${candidate} generated, not yet confirmed` : ''}${notApplicable ? ` · ${notApplicable} not applicable` : ''}</span></span><span class="matrix-stage__percent">${share}%</span>`
      + `<span class="matrix-strip" style="--marks:${statuses.length}" role="img" aria-label="${label}: ${valued} of ${total} applicable M3 tokens ${verb}, ${match} match, ${notApplicable} not applicable">${marks}</span></div>`;
  }).join('')}</div>`;
  const refs = visibleRefs();
  const card = (component: Component) => {
    const figure = byComponent.get(component.id) ?? (() => {
      const own = componentTokens(component.id);
      if (!own) return undefined;
      const owned = own.tokens.filter(t => !t.shared);
      const cardTokens = owned.length ? owned : own.tokens;
      return {
        id: component.id,
        name: component.name,
        href: `/components/${component.id}/specs/`,
        own,
        owned,
        material: tokenCoverage(cardTokens, 'material'),
        compose: tokenCoverage(cardTokens, 'compose'),
      };
    })();
    if (figure) {
      const href = figure.href;
      const heading = href ? `<h3><a href="${href}">${escape(figure.name)}</a></h3>` : `<h3>${escape(figure.name)}</h3>`;
      const actions = href
        ? `<div class="component-card__actions"><a class="mtrl-button mtrl-button--tonal mtrl-button--s mtrl-button--round" href="${href}" aria-label="${escape(`${figure.name}: specs`)}"><span class="mtrl-button__text">Specs</span></a>`
          + `<a class="mtrl-icon-button mtrl-icon-button--standard mtrl-icon-button--s mtrl-icon-button--round" href="/components/${escape(figure.id)}/" aria-label="${escape(`${figure.name}: component page`)}" title="Component page"><span class="mtrl-icon-button__icon">${symbols.arrowForward}</span></a></div>`
        : '';
      const body = `<div class="component-card__body">${heading}<p>${figure.material.total} M3 tokens</p>${actions}</div>`;
      return m('card', { variant: 'filled', class: 'component-card matrix-component-card' }, m3Stage(figure) + body);
    }
    const href = `/components/${component.id}/specs/`;
    const drift = component.properties.filter(row => refs.some(r => row.status[r] === 'drift')).length;
    const noValue = component.properties.filter(row => refs.every(r => row.status[r] === 'no-value')).length;
    const stage = `<div slot="media" class="matrix-stage">${refs.map(ref => {
      const percent = percentOf(component.properties, ref);
      const t = tally(component.properties, ref);
      return `<div class="matrix-stage__ref"><span class="matrix-stage__label">vs ${REF[ref]}<span class="matrix-stage__count">${t.match} of ${t.match + t.drift}${t.drift ? ` · ${t.drift} drift` : ''}</span></span><span class="matrix-stage__percent">${percent === null ? '—' : `${percent}%`}</span>`
        + `${strip(component.properties, ref)}</div>`;
    }).join('')}</div>`;
    const body = `<div class="component-card__body"><h3><a href="${href}">${escape(component.name)}</a></h3>`
      + `<p>${component.properties.length} properties · ${drift ? `${drift} drift` : 'no drift'}${noValue ? ` · ${noValue} with no value` : ''}</p>`
      + (showCompose ? cardCoverage(componentCoverage(loadCoverage(matrix.material), component.id)) : '')
      + `<div class="component-card__actions"><a class="mtrl-button mtrl-button--tonal mtrl-button--s mtrl-button--round" href="${href}" aria-label="${escape(`${component.name}: properties`)}"><span class="mtrl-button__text">Properties</span></a>`
      + `<a class="mtrl-icon-button mtrl-icon-button--standard mtrl-icon-button--s mtrl-icon-button--round" href="/components/${escape(component.id)}/" aria-label="${escape(`${component.name}: component page`)}" title="Component page"><span class="mtrl-icon-button__icon">${symbols.arrowForward}</span></a></div></div>`;
    return m('card', { variant: 'filled', class: 'component-card matrix-component-card' }, stage + body);
  };
  const placed = new Set<string>();
  const sectionGroups = sections.map(section => {
    const items = section.items.map(item => {
      const fromMatrix = byId.get(item.slug);
      if (fromMatrix) { placed.add(fromMatrix.id); return fromMatrix; }
      const fromExport = byComponent.get(item.slug);
      if (fromExport) { placed.add(fromExport.id); return { id: fromExport.id, name: fromExport.name, properties: [] }; }
      return undefined;
    }).filter((c): c is Component => !!c)
      // The bottom app bar has no page of its own here (it redirects to the toolbar): its rows count on the toolbar's card.
      .map(c => c.id === 'toolbar' && byId.has('bottom-app-bar') ? { ...c, properties: [...c.properties, ...byId.get('bottom-app-bar')!.properties] } : c);
    if (!items.length) return '';
    return `<section class="component-catalog__section docs-group" aria-labelledby="matrix-${escape(section.id)}"><h2 id="matrix-${escape(section.id)}">${escape(section.name)}</h2><div class="component-grid">${items.map(card).join('')}</div></section>`;
  }).filter(Boolean);
  // Include export owners absent from the navigation sections (e.g. scroll-fields) on the full Overview page.
  const extraOwners = sections.length > 1 ? figures.filter(f => !placed.has(f.id)) : [];
  if (extraOwners.length) {
    sectionGroups.push(`<section class="component-catalog__section docs-group" aria-labelledby="matrix-other"><h2 id="matrix-other">Other components</h2><div class="component-grid">${extraOwners.map(f => card({ id: f.id, name: f.name, properties: [] })).join('')}</div></section>`);
  }
  const grid = sectionGroups.join('');
  const stripTokens = [...sections.flatMap(section => section.items.flatMap(item => byComponent.get(item.slug)?.own.tokens ?? [])), ...extraOwners.flatMap(f => f.own.tokens)];
  const summary = exportSummary();
  const head = allTokens.length
    ? implementationCards(matrix, rows, null, { count, read, tokens: allTokens, measured, provenance, summary, headline: liveTotals(), overview: true }) + methodology()
    : facts(matrix, rows, matrix.components.length) + summaryCards(rows, coverageLine(loadCoverage(matrix.material), loadCoverage(matrix.material)?.totals ?? null, 'matrix-coverage')) + LEGEND;
  const toc = allTokens.length
    ? [{ id: 'specs-overview', title: 'Overview' }, { id: 'specs-methodology', title: 'Methodology' }, ...[['sources', 'Sources'], ['measure', 'How material is measured'], ['statuses', 'What each status means'], ['teams', 'How the conformance teams work'], ['records', 'How the results are kept honest'], ['ci', 'Continuous integration'], ['browse', 'Browse the results']].map(([id, title]) => ({ id: `specs-method-${id}`, title, level: 3 }))]
    : undefined;
  // The Overview without the component cards (the owner, 2026-12-17): the summary and the Methodology only.
  return { html: `<div class="matrix-index">${liveBanner()}${head}${caution(matrix)}${allTokens.length ? '' : grid}</div>`, toc };
}

/** One component's M3 tokens: its summary cards, legend, token-set select, and rows by state. */
export function specsComponent(id: string): { html: string; name: string; toc: { id: string; title: string }[] } | null {
  const m3 = componentTokens(id);
  if (!m3) return null;
  const matrix = load();
  const component = matrix.components.find(c => c.id === id)
    ?? (isComponent(id) ? { id, name: components[id].name, properties: [] } : null);
  if (!component) return null;

  const showCompose = isComposeShown();
  const refs = visibleRefs();
  // Flutter stays off the page for now (the owner, 2026-12-06): no card, no column.
  const flutter = hasValues(m3.tokens, 'flutter') && FLUTTER_SHOWN;
  const lede = flutter
    ? `The ${escape(component.name.toLowerCase())}'s tokens in ${escape(guidelinesFullName)}, the reference, and in three of its implementations: material, for the web; ${escape(composeFullName)}; and Flutter's Material 3. Token by token: each value, and whether it matches.`
    : showCompose
      ? `The ${escape(component.name.toLowerCase())}'s tokens in ${escape(guidelinesFullName)}, the reference, and in two of its implementations: material, for the web, and ${escape(composeFullName)}. Token by token: each value, and whether it matches.`
      : `The ${escape(component.name.toLowerCase())}'s tokens in ${escape(guidelinesFullName)}, the reference, and in material, for the web. Token by token: each value, and whether it matches.`;
  // The token list's own heading after the cards, as M3's "Tokens & specs" (the owner, 2026-12-06).
  // The marks' legend sits just before the list (the owner, 2026-12-11).
  const tokensHeading = `<header class="matrix-masthead matrix-masthead--tokens"><h2 id="${escape(component.id)}-title">Tokens &amp; specs</h2>`
    + `<p class="matrix-lede">Every token of the ${escape(component.name.toLowerCase())}, set by set: its value in M3, and in ${showCompose ? 'each implementation' : 'material'}.</p>${tokenTableLegend(m3.tokens)}</header>`;
  // The page's title names the component, as large as M3's own (the owner, 2026-12-11: display large, 57px).
  const masthead = `<header class="matrix-masthead"><h2 id="matrix-summary">${escape(component.name)} specs</h2>`
    + `<p class="matrix-lede">${lede}${specsPublic ? ' <a class="text-link" href="/specs/">Every component</a>' : ''}</p>`
    + `</header>`;

  const ownedTokens = m3.tokens.filter(t => !t.shared);
  const sharedTokens = m3.tokens.filter(t => t.shared);
  // A component whose tokens are all shared from another family (Select -> Text fields) summarises those shared tokens.
  const cardTokens = ownedTokens.length ? ownedTokens : m3.tokens;
  const sharedOwners = [...new Set(sharedTokens.map(t => t.owner).filter((o): o is string => !!o))];
  const summary = exportSummary();
  const familyTotals = summary?.families?.[component.id];
  const familySummary: ExportSummary | undefined = familyTotals
    ? { material: familyTotals, meta: summary!.meta }
    : undefined;
  const sharedNote = sharedTokens.length
    ? `${sharedTokens.length} shared with ${sharedOwners.map(ownerLabel).join(', ') || 'other components'}`
    : undefined;

  // The tab's own "Specs" link leads the list and points at the page title (on-this-page.ts).
  return { name: component.name, toc: [{ id: `${component.id}-title`, title: 'Tokens & specs' }], // Rendered as the script leaves it (the owner, 2026-12-04: nothing builds after load): rows closed, the controls
    // shown, its material elements drawn (server-render.ts); the script only listens. Without scripts, the noscript
    // style opens every row and hides the controls.
    html: serverRender(`<noscript><style>.matrix--scripted .matrix-row .matrix-detail { display: grid; } .matrix--scripted :is(.matrix-controls, .matrix-row__toggle, .matrix-filters-toggle, .matrix-search, .matrix-filters) { display: none; }</style></noscript><div class="matrix matrix--scripted" data-refs="${refs.join(' ')}">${liveBanner()}${masthead}${implementationCards(matrix, component.properties, componentCoverage(loadCoverage(matrix.material), component.id), { count: familyTotals?.denominator ?? tokenCoverage(cardTokens, 'material').total, read: m3.read, tokens: cardTokens, measured: m3.measured, provenance: m3.provenance, summary: familySummary, sharedNote }, flutter)}${caution(matrix)}${tokensHeading}<div class="matrix-panel"><section class="token-section" aria-labelledby="${escape(component.id)}-title">${tokenTable(component.name, m3.tokens, m, '', m3.roles, m3.unmapped)}</section></div></div>`, ['m-progress', 'm-select', 'm-select-option', 'm-button']) };
}

// ---------------------------------------------------------------------------------------------------------------
// The matrix as one list (the owner, 2026-11-26): every row, grouped by component, in a vlist that pages through
// md3.io's API. The server renders each row's markup, so the client only places it.

/** One row's line: its property, both references' values with their status, and material's value. */
const rowLine = (row: Row): string => {
  const qualifier = [row.variant, row.state].filter(Boolean).join(' · ');
  return `<div class="matrix-row__main">`
    + `<div class="matrix-row__name"><span><span class="matrix-row__anchor">${escape(row.property)}</span>${qualifier ? `<span class="matrix-muted">${escape(qualifier)}</span>` : ''}</span></div>`
    + visibleRefs().map(r => `<div class="matrix-row__cell" data-col="${r}"><span class="matrix-value">${escape(refValue(row, r) ?? '—')}</span>${glyph(row.status[r], r)}</div>`).join('')
    + `<div class="matrix-row__cell matrix-row__material" data-col="material"><span class="matrix-value">${escape(row.material.value)}</span></div></div>`;
};

type ListItem = { id: string; group: string; html: string; csv: string[] };

/** A page of the list, in component order, after the page's search and filters:
 *  `{ items, total }` for vlist's data plugin. q searches; status, aspect take comma lists; ref is spec or compose. */
let index: Database | null = null;
/** The SQLite index of every vendored release (or the sample), built once per server start. */
const specsIndexDb = (): Database => index ??= buildIndex((specsVersions().length ? specsVersions() : ['sample']).map(version => ({ version, matrix: loadMatrix(version === 'sample' ? null : version)! })));

export function specsRows(params: URLSearchParams): { items: ListItem[]; total: number; candidate?: number; statusCounts?: Record<string, number>; groups?: Record<string, number> } | null {
  const tokens = matrixTokens();
  if (tokens) {
    const list = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean);
    const result = queryTokens(tokens.db, { q: params.get('q') ?? '', material: list('material'), compose: list('compose'), kinds: list('kind'), components: list('component'),
      offset: Math.max(0, Math.floor(Number(params.get('offset')) || 0)), limit: Math.min(1000, Math.max(1, Math.floor(Number(params.get('limit')) || 50))) });
    return { total: result.total, candidate: result.candidate, statusCounts: result.statusCounts, groups: result.groups, items: result.rows.map(({ component, token }) => ({ id: `${component}:${token.key}`, group: component,
      html: `<div class="token-row">${tokenCells(token, tokens.owners.get(component)!.roles, true)}</div>`,
      csv: [tokens.names.get(component)!, tokenName(token), token.key, String(token.value ?? ''), String(token.implementations?.material?.value ?? ''), String(token.implementations?.compose?.value ?? '')] })) };
  }
  const requested = params.get('version');
  if (requested && !specsVersions().includes(requested)) return null;
  const version = requested ?? specsVersions()[0] ?? 'sample';
  const list = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean);
  const { rows, total } = queryRows(specsIndexDb(), {
    version, q: params.get('q') ?? '', statuses: list('status'), aspects: list('aspect'),
    refs: list('ref').filter((r): r is Ref => REFS.includes(r as Ref)), component: params.get('component') ?? undefined,
    offset: Math.max(0, Number(params.get('offset')) || 0), limit: Math.min(1000, Math.max(1, Number(params.get('limit')) || 50)),
  });
  return { total, items: rows.map(row => ({ id: row.id, group: row.componentName, html: rowLine(row), csv: [row.componentName, [row.property, row.variant, row.state].filter(Boolean).join(', '), row.aspect, row.status.spec, row.status.compose] })) };
}

const controlsFor = (rows: Row[]) => {
  const aspects = [...new Set(rows.map(row => row.aspect))];
  const chip = (group: string, value: string, label: string, count: number) => m('chip', { variant: 'filter', value: `${group}:${value}`, label });
  const countBy = (key: (row: Row) => boolean) => rows.filter(key).length;
  const refs = visibleRefs();
  return `<div class="matrix-controls" role="search">`
    + m('text-field', { variant: 'outlined', label: 'Search properties', 'leading-icon': symbols.search, class: 'matrix-search', density: 'compact' })
    + `<div class="matrix-chip-groups">`
    + `<div class="matrix-chip-group"><span>Status</span>${m('chips', { selection: 'multiple', 'aria-label': 'Status', class: 'matrix-chips', 'data-group': 'status' }, (['match', 'drift', 'no-value'] as const).map(st => chip('status', st, STATUS[st].label, countBy(row => refs.some(r => row.status[r] === st)))).join(''))}</div>`
    + (refs.length > 1 ? `<div class="matrix-chip-group"><span>Against</span>${m('chips', { selection: 'single', 'aria-label': 'Against', class: 'matrix-chips', 'data-group': 'ref' }, refs.map(r => chip('ref', r, REF[r], countBy(row => refValue(row, r) !== null))).join(''))}</div>` : '')
    + `<div class="matrix-chip-group"><span>Aspect</span>${m('chips', { selection: 'multiple', 'aria-label': 'Aspect', class: 'matrix-chips', 'data-group': 'aspect' }, aspects.map(a => chip('aspect', a, ASPECT[a] ?? a, countBy(row => row.aspect === a))).join(''))}</div>`
    + `</div></div>`;
};

/** M3 exports drive the Matrix; the older property list remains the no-export fallback. */
let tokenMatrix: { key: string; value: ReturnType<typeof createTokenMatrix> } | undefined;
function createTokenMatrix() {
  const owners = new Map(tokenOwners().map(id => [id, componentTokens(id)!] as const).filter(([, value]) => !!value));
  if (!owners.size) return null;
  const names = new Map(load().components.map(c => [c.id, c.name]));
  const pages = new Map([...owners.keys()].map(id => [id, names.has(id) || isComponent(id) ? `/components/${id}/specs/` : null]));
  for (const id of owners.keys()) if (!names.has(id)) names.set(id, isComponent(id) ? components[id].name : id.charAt(0).toUpperCase() + id.slice(1).replaceAll('-', ' '));
  const entries = [...owners].flatMap(([component, own]) => own.tokens.map(token => ({ component, token })));
  return { owners, names, pages, entries, db: buildTokenIndex(entries) };
}
export const matrixTokens = () => {
  const key = exportFingerprint() ?? '';
  if (tokenMatrix && tokenMatrix.key === key) return tokenMatrix.value;
  tokenMatrix?.value?.db.close();
  const value = createTokenMatrix();
  tokenMatrix = { key, value };
  return value;
};

function tokenMatrixList(tokens: NonNullable<ReturnType<typeof matrixTokens>>): { html: string; name: string } {
  const chip = (group: string, value: string, label: string) => m('chip', { variant: 'filter', value: `${group}:${value}`, label });
  const conditional = ['declared', 'candidate', 'not-yet-measured', 'not-measurable', 'not-applicable', 'not-implemented'];
  const ownedEntries = tokens.entries.filter(({ token }) => !token.shared);
  const statusCount = (id: string, value: string) => ownedEntries.filter(({ token }) => implementationStatus(token, id) === value).length;
  const group = (id: string, label: string, values: [string, string][]) => {
    const chips = values.flatMap(([value, name]) => {
      if (!conditional.includes(value)) return [chip(id, value, name)];
      const count = statusCount(id, value);
      return count ? [chip(id, value, `${name} (${count})`)] : [];
    });
    return `<div class="matrix-chip-group"><span>${label}</span>${m('chips', { selection: 'multiple', 'aria-label': label, class: 'matrix-chips', 'data-group': id }, chips.join(''))}</div>`;
  };
  const showCompose = isComposeShown();
  const component = m('select', { variant: 'outlined', density: 'compact', label: 'Component', value: 'all', class: 'token-set matrix-component' }, m('select-option', { value: 'all' }, 'All components') + [...tokens.owners.keys()].map(id => m('select-option', { value: id }, escape(tokens.names.get(id)!))).join(''));
  const search = m('search', { placeholder: 'Search tokens', 'aria-label': 'Search tokens', 'no-expand-on-focus': true, class: 'token-search matrix-search' });
  const filters = `<div class="matrix-header matrix-controls" role="search"><div class="matrix-toolbar token-toolbar">${component}${search}</div><div class="matrix-chip-groups matrix-token-filters">`
    + group('material', 'material', [['match', 'Matches'], ['differs', 'Differs'], ['candidate', 'Not yet confirmed'], ['not-yet-measured', 'Not yet measured'], ['not-measurable', 'Not measurable'], ['not-applicable', 'Not applicable'], ['not-implemented', 'Not implemented']])
    + (showCompose ? group('compose', 'Compose Material 3', [['match', 'Matches'], ['declared', 'Not compared'], ['differs', 'Differs'], ['candidate', 'Not yet confirmed'], ['not-yet-measured', 'Not yet measured'], ['not-measurable', 'Not measurable'], ['no-value', 'Not declared'], ['not-applicable', 'Not applicable'], ['not-implemented', 'Not implemented']]) : '')
    + group('kind', 'Kind', [...new Set(ownedEntries.map(({ token }) => kindOf(token)))].sort().map(kind => [kind, kind])) + '</div></div>';
  const folder = (id: string, count: number) => tokenFolderLabel(tokens.pages.get(id) ? `<a href="${escape(tokens.pages.get(id)!)}">${escape(tokens.names.get(id)!)}</a>` : escape(tokens.names.get(id)!), count);
  const ownedOf = (own: { tokens: Token[] }) => own.tokens.filter(t => !t.shared);
  const links = [...tokens.owners].map(([id, own]) => `<div data-component="${escape(id)}">${folder(id, ownedOf(own).length)}</div>`).join('');
  // Render only the first screen of owned rows on the server so /specs/matrix/ ships as a small shell
  // while the first frame already shows the column header, first component group and rows with zero shift.
  const FIRST_SCREEN_ROWS = 20;
  let remaining = FIRST_SCREEN_ROWS;
  const fallbackParts: string[] = [];
  for (const [id, own] of tokens.owners) {
    if (remaining <= 0) break;
    const owned = ownedOf(own);
    if (!owned.length) continue;
    const slice = owned.slice(0, remaining);
    remaining -= slice.length;
    fallbackParts.push(`<h2 class="matrix-group">${folder(id, owned.length)}</h2><ul class="token-rows">${slice.map(token => `<li class="token-row">${tokenCells(token, own.roles, true)}</li>`).join('')}</ul>`);
  }
  const fallback = tokenColumns() + fallbackParts.join('');
  const total = ownedEntries.length;
  const head = liveHead();
  const rev = head ? `${LIST_REV}-${head.material.commit.slice(0, 7)}-${Date.parse(head.generatedAt) || 0}` : LIST_REV;
  const matrix = load();
  const summary = exportSummary();
  const ownList = [...tokens.owners.values()];
  const latestMeasured = ownList.map(o => o.measured).filter((m): m is NonNullable<typeof m> => !!m).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
  const prov = materialProvenance(
    summary?.meta ? { commit: summary.meta.commit, materialVersion: summary.meta.version, generatedAt: summary.meta.generatedAt } : ownList[0]?.provenance,
    latestMeasured, matrix.material, matrix.measured,
  );
  const n = (x: number) => x.toLocaleString('en');
  const tokenLine = summary
    ? `<p class="matrix-coverage">${prov.inline} · <strong>${n(summary.material.denominator)} tokens</strong> (${n(summary.material.match)} match · ${n(summary.material.differs)} differ · ${n(summary.material.candidate)} unconfirmed${summary.material.notYetMeasured ? ` · ${n(summary.material.notYetMeasured)} unmeasured` : ''} · ${n(summary.material.notMeasurable)} not measurable · ${n(summary.material.acceptedDeviation)} accepted · ${n(summary.material.notImplemented)} not implemented; ${n(summary.material.notApplicable)} not applicable · ${n(summary.material.noValue)} no value${showCompose && summary.compose ? ` · Compose ${n(summary.compose.match)} match · ${n(summary.compose.declared)} not compared` : ''})</p>`
    : `<p class="matrix-coverage">${prov.inline}</p>`;
  return { name: 'Every M3 token', html: `<div class="matrix matrix--list matrix--tokens" data-impls="${showCompose ? 2 : 1}">${liveBanner()}<header class="matrix-masthead"><h2 class="matrix-list-title">Every M3 token</h2><p>Every M3 token of every component: its value in M3 and in ${showCompose ? 'each implementation' : 'material'}. Each token is counted once under its owning component.</p>${tokenLine}${tokenLegend(ownedEntries.map(({ token }) => token))}</header><div class="matrix-panel token-table matrix-token-table" data-impls="${showCompose ? 2 : 1}">${filters}<p class="matrix-footer" role="status"><strong data-matrix-count>${n(total)}</strong> of ${n(total)} owned rows shown<span class="sr-only" data-matrix-sort-status aria-live="polite"></span></p><div class="matrix-stage-box"><div class="matrix-list" data-endpoint="/api/specs/m3/tokens/" data-rev="${escape(rev)}" aria-label="Specs, every M3 token"></div><div class="matrix-fallback">${fallback}</div></div><p class="matrix-empty" hidden>No token matches</p></div><div class="matrix-group-links" hidden>${links}</div></div>` };
}

export function specsList(): { html: string; name: string } {
  const tokens = matrixTokens();
  if (tokens) return tokenMatrixList(tokens);
  const matrix = load();
  const rows = matrix.components.flatMap(component => component.properties);
  const head = `<header class="matrix-masthead"><h2 class="matrix-list-title">Every property</h2>${facts(matrix, rows, matrix.components.length)}</header>`;
  const refs = visibleRefs();
  const colhead = `<div class="matrix-colhead" aria-hidden="true"><span>Property</span>${refs.map(r => `<span data-col="${r}">${REF[r]}</span>`).join('')}<span data-col="material">material</span></div>`;
  const fallback = matrix.components.map(component => `<h2 class="matrix-group">${escape(component.name)}</h2><ul class="matrix-rows">${component.properties.map(row => `<li class="matrix-row">${rowLine(row)}</li>`).join('')}</ul>`).join('');
  // The count sits in the list's footer, as on the Coverage tab (the owner, 2026-11-27): no tray, no CSV copy.
  const footer = `<p class="matrix-footer" role="status"><strong data-matrix-count>${rows.length}</strong> of ${rows.length} properties</p>`;
  return { name: 'Every property', html: `<div class="matrix matrix--list" data-refs="${refs.join(' ')}">${head}${summaryCards(rows, isComposeShown() ? coverageLine(loadCoverage(matrix.material), loadCoverage(matrix.material)?.totals ?? null, 'matrix-coverage') : '')}${caution(matrix)}${controlsFor(rows)}${colhead}<div class="matrix-list" data-rev="${LIST_REV}" aria-label="Specs, every property"></div><p class="matrix-empty" hidden>No property matches the search and filters.</p>${footer}<div class="matrix-fallback">${fallback}</div></div>` };
}

// ---------------------------------------------------------------------------------------------------------------
// The derived counts (noted 2026-11-26): worked out from the file, never stored or edited.
type Counts = { rows: number } & Record<Ref, { match: number; drift: number; noValue: number }> & { materialOnly: number; disagree: number };
const counts = (rows: Row[]): Counts => ({
  rows: rows.length,
  spec: tally(rows, 'spec'), compose: tally(rows, 'compose'),
  // Neither reference gives a value: material's own, not a gap.
  materialOnly: rows.filter(row => REFS.every(r => refValue(row, r) === null)).length,
  // Both references give a value and they differ: the conflicts the owner decides.
  disagree: rows.filter(disagrees).length,
});
const disagrees = (row: Row) => { const a = refValue(row, 'spec'), b = refValue(row, 'compose'); return a !== null && b !== null && a.replace(/\s+/g, '').toLowerCase() !== b.replace(/\s+/g, '').toLowerCase(); };

/** The summary at a version: the release's facts, its counts overall, per component and per aspect, and the ids of
 *  the rows whose references disagree. */
export function specsSummary(version: string | null) {
  const matrix = loadMatrix(version);
  if (!matrix) return null;
  const rows = matrix.components.flatMap(c => c.properties);
  const aspects = [...new Set(rows.map(r => r.aspect))];
  return {
    schema: matrix.schema, material: matrix.material, sample: matrix.sample ?? false, measured: matrix.measured, references: matrix.references,
    total: counts(rows),
    components: matrix.components.map(c => ({ id: c.id, name: c.name, ...counts(c.properties) })),
    aspects: aspects.map(a => ({ id: a, name: ASPECT[a] ?? a, ...counts(rows.filter(r => r.aspect === a)) })),
    disagree: rows.filter(disagrees).map(r => r.id),
    coverage: loadCoverage(matrix.material) && { compose: loadCoverage(matrix.material)!.compose, totals: loadCoverage(matrix.material)!.totals, components: loadCoverage(matrix.material)!.components },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The Coverage tab (the owner, 2026-11-27): every Compose Material 3 token of material's coverage.json in one list,
// grouped by component, with its status: measured (linked to the matrix row that measures it), unmeasured, or not
// applicable (with the reason). vlist pages through /api/specs/coverage/, as the Matrix tab's list does.
const TOKEN_STATUS: Record<TokenStatus, { label: string; icon: string }> = {
  measured: { label: 'Measured', icon: symbols.check },
  unmeasured: { label: 'Unmeasured', icon: symbols.remove },
  'not-applicable': { label: 'Not applicable', icon: symbols.close },
};
const KIND: Record<string, string> = { dp: 'Size', 'typography-role': 'Type', 'colour-role': 'Colour', elevation: 'Elevation', shape: 'Shape', opacity: 'Opacity', other: 'Other' };
const componentName = (id: string) => load().components.find(c => c.id === id)?.name ?? id.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
const tokenLine = (entry: CoverageEntry): string => {
  const status = TOKEN_STATUS[entry.status];
  const value = entry.value === null || entry.value === undefined ? '—' : String(entry.value);
  const name = `<span class="coverage-row__token">${escape(entry.token)}</span><span class="matrix-muted">${escape(entry.file.replace(/\.kt$/, ''))}</span>`;
  const detail = entry.status === 'measured' && entry.rowId ? `<a class="text-link" href="/components/${escape(entry.rowId.split('/')[0]!)}/specs/#${escape(entry.rowId)}">In the matrix</a>`
    : entry.reason ? `<span class="matrix-muted">${escape(referenceProse(entry.reason))}</span>` : '';
  return `<div class="coverage-row__name">${name}</div><div class="coverage-row__cell" data-col="kind">${escape(KIND[entry.kind] ?? entry.kind)}</div>`
    + `<div class="coverage-row__cell" data-col="value"><span class="matrix-value">${escape(value)}</span></div>`
    + `<div class="coverage-row__cell coverage-row__status" data-col="status"><span class="status-dot status-dot--${entry.status === 'measured' ? 'match' : entry.status === 'unmeasured' ? 'no-value' : 'not-applicable'}" aria-hidden="true"></span>${status.label}</div>`
    + `<div class="coverage-row__cell" data-col="detail">${detail}</div>`;
};
const latestCoverage = () => loadCoverage(load().material);

/** One page of the coverage list: ?q (each word a prefix of the token, file or component), ?status, ?kind, ?component. */
export function specsCoverageRows(params: URLSearchParams): { items: { id: string; group: string; html: string; csv: string[] }[]; total: number } | null {
  const coverage = latestCoverage();
  if (!coverage) return null;
  const list = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean);
  const statuses = list('status'), kinds = list('kind'), component = params.get('component');
  const words = (params.get('q') ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const order = new Map(load().components.map((c, i) => [c.id, i]));
  const matching = coverage.entries
    .filter(e => (!statuses.length || statuses.includes(e.status)) && (!kinds.length || kinds.includes(e.kind)) && (!component || e.component === component))
    .filter(e => { const text = `${e.token} ${e.file} ${e.component} ${componentName(e.component)}`.toLowerCase().split(/[^a-z0-9]+/); return words.every(w => text.some(t => t.startsWith(w)) || `${e.token}`.toLowerCase().includes(w)); })
    .sort((a, b) => (order.get(a.component) ?? 999) - (order.get(b.component) ?? 999) || a.component.localeCompare(b.component));
  const offset = Math.max(0, Number(params.get('offset')) || 0), limit = Math.min(2500, Math.max(1, Number(params.get('limit')) || 50));
  return { total: matching.length, items: matching.slice(offset, offset + limit).map(e => ({ id: `${e.file}/${e.token}`, group: componentName(e.component), html: tokenLine(e), csv: [componentName(e.component), e.file, e.token, e.kind, String(e.value ?? ''), e.status, e.rowId ?? e.reason ?? ''] })) };
}

function componentCoveragePage(figures: ReturnType<typeof componentTokenCoverage>): { html: string } {
  const matrix = load();
  const showCompose = isComposeShown();
  const sortOptions = showCompose
    ? [['name', 'Name'], ['material', 'material coverage'], ['compose', 'Compose Material 3 coverage']]
    : [['name', 'Name'], ['material', 'material coverage']];
  const options = sortOptions.map(([value, name]) => m('select-option', { value }, name!)).join('');
  const toolbar = `<div class="matrix-header matrix-controls" role="search"><div class="matrix-toolbar token-toolbar">`
    + m('select', { variant: 'outlined', density: 'compact', label: 'Sort by', value: 'name', class: 'token-set coverage-sort' }, options)
    + m('search', { placeholder: 'Search components', 'aria-label': 'Search components', 'no-expand-on-focus': true, class: 'token-search coverage-search' }) + '</div>';
  const filterGroups = showCompose ? [['material', 'material'], ['compose', 'Compose Material 3']] : [['material', 'material']];
  const filters = `<div class="matrix-chip-groups matrix-token-filters">${filterGroups.map(([id, label]) => `<div class="matrix-chip-group"><span>${label}</span>${m('chips', { selection: 'multiple', 'aria-label': label, class: 'matrix-chips', 'data-group': id }, ['full', 'partial', 'none'].map(state => m('chip', { variant: 'filter', value: `${id}:${state}`, label: state[0]!.toUpperCase() + state.slice(1) })).join(''))}</div>`).join('')}</div></div>`;
  const cell = (figure: typeof figures[number], id: 'material' | 'compose') => {
    const { valued, total, share, differs, declared, candidate, notYetMeasured, notMeasurable, notApplicable, acceptedDeviation, notImplemented } = figure[id];
    const label = id === 'material' ? 'material' : 'Compose Material 3', verb = id === 'material' ? 'measured' : 'declared';
    return `<div class="component-coverage__impl"><span class="component-coverage__label">${label}</span><div class="component-coverage__numbers"><span>${valued} of ${total} ${verb}</span><strong>${share}%</strong></div>`
      + m('progress', { variant: 'linear', value: share, max: 100, buffer: 0, class: `component-coverage__meter${differs ? ' component-coverage__meter--differs' : ''}`, 'aria-label': `${figure.name}, ${label}: ${valued} of ${total} M3 tokens ${verb}, ${share}%` }) + ([[declared, 'declared', 'declared, not compared'], [candidate, 'candidate', 'generated, not yet confirmed'], [notYetMeasured, 'not-yet-measured', 'not yet measured'], [notMeasurable, 'not-measurable', 'not measurable'], [notApplicable, 'not-applicable', 'not applicable'], [acceptedDeviation, 'accepted-deviation', 'accepted deviation'], [notImplemented, 'not-implemented', 'not implemented']] as const).filter(([count]) => count > 0).map(([count, status, label]) => `<span class="component-coverage__status-note${status === 'candidate' ? ' component-coverage__candidate' : ''}">${dot(status)} ${count} ${label}</span>`).join('') + '</div>';
  };
  const rows = [...figures].sort((a,b) => a.name.localeCompare(b.name)).map(figure => `<li class="component-coverage__row" data-name="${escape(figure.name)}" data-search="${escape(`${figure.name} ${figure.id}`.toLowerCase())}" data-material="${figure.material.state}"${showCompose ? ` data-compose="${figure.compose.state}"` : ''} data-material-share="${figure.material.valued / figure.material.total}"${showCompose ? ` data-compose-share="${figure.compose.valued / figure.compose.total}"` : ''}>${figure.href ? `<a href="${figure.href}">${escape(figure.name)}</a>` : `<span>${escape(figure.name)}</span>`}<span class="component-coverage__total">${figure.material.total}</span>${cell(figure, 'material')}${showCompose ? cell(figure, 'compose') : ''}</li>`).join('');
  // No cards on Coverage either (the owner, 2026-12-17): one introduction, then the list.
  const head = `<p class="specs-intro">${showCompose
    ? "Coverage counts, for each component, how many of its M3 tokens each implementation has a value for: measured in material's browser runs, declared in Compose Material 3's token files."
    : "Coverage counts, for each component, how many of its M3 tokens material has measured in the browser, whether the value matches or not."} Whether those values conform is on the <a href="/specs/">Overview</a>. Tokens that don't apply to material are left out of each count. Sort, search, or filter the list by full, partial or no coverage.</p>`;
  const cards = '';
  return { html: serverRender(`<div class="matrix matrix--tokens matrix--component-coverage matrix--scripted" data-impls="${showCompose ? 2 : 1}">${liveBanner()}${head}${cards}<div class="matrix-panel token-table matrix-token-table">${toolbar}${filters}<p class="matrix-footer" role="status"><strong data-matrix-count>${figures.length}</strong> of ${figures.length} components shown</p><div class="component-coverage__head" aria-hidden="true"><span>Component</span><span>M3 tokens</span><span>material</span>${showCompose ? '<span>Compose Material 3</span>' : ''}</div><ul class="component-coverage__rows">${rows}</ul><p class="matrix-empty" hidden>No component matches</p></div></div>`, ['m-card', 'm-progress', 'm-select', 'm-select-option', 'm-search', 'm-chips']) };
}

/** The Coverage tab's page: the coverage line and per-status cards, search and filters, the list and the tray. */
export function specsCoverage(): { html: string } {
  const figures = componentTokenCoverage();
  if (figures.length) return componentCoveragePage(figures);
  const coverage = latestCoverage();
  if (!coverage) return { html: '<p>No coverage file yet.</p>' };
  const t = coverage.totals;
  const statusCount: Record<TokenStatus, number> = { measured: t.measured, unmeasured: t.unmeasured, 'not-applicable': t.notApplicable };
  const cards = `<div class="matrix-summary">${(['measured', 'unmeasured', 'not-applicable'] as const).map(st => m('card', { variant: 'filled', class: 'matrix-card' },
    `<p class="matrix-card__browser">${TOKEN_STATUS[st].label}</p><p class="matrix-card__score"><strong>${statusCount[st].toLocaleString('en')}</strong> tokens</p>`)).join('')}</div>`;
  const kinds = [...new Set(coverage.entries.map(e => e.kind))];
  const chip = (group: string, value: string, label: string) => m('chip', { variant: 'filter', value: `${group}:${value}`, label });
  const controls = `<div class="matrix-controls" role="search">`
    + m('text-field', { variant: 'outlined', label: 'Search tokens', 'leading-icon': symbols.search, class: 'matrix-search', density: 'compact' })
    + `<div class="matrix-chip-groups">`
    + `<div class="matrix-chip-group"><span>Status</span>${m('chips', { selection: 'multiple', 'aria-label': 'Status', class: 'matrix-chips', 'data-group': 'status' }, (['measured', 'unmeasured', 'not-applicable'] as const).map(st => chip('status', st, TOKEN_STATUS[st].label)).join(''))}</div>`
    + `<div class="matrix-chip-group"><span>Kind</span>${m('chips', { selection: 'multiple', 'aria-label': 'Kind', class: 'matrix-chips', 'data-group': 'kind' }, kinds.map(k => chip('kind', k, KIND[k] ?? k)).join(''))}</div>`
    + `</div></div>`;
  const colhead = `<div class="matrix-colhead coverage-colhead" aria-hidden="true"><span>Token</span><span data-col="kind">Kind</span><span data-col="value">Value</span><span data-col="status">Status</span><span data-col="detail">Measured by</span></div>`;
  // The count sits in the list's footer (the owner, 2026-11-27): no tray, no CSV copy.
  // A token several components share is an entry under each (2026-11-27): the footer says both, so its
  // count never reads as a mismatch with the totals.
  const distinct = (t.measured + t.unmeasured).toLocaleString('en');
  const footer = `<p class="matrix-footer" role="status"><strong data-matrix-count>${coverage.entries.length.toLocaleString('en')}</strong> of ${coverage.entries.length.toLocaleString('en')} entries · ${distinct} distinct tokens</p>`;
  const matrix = load();
  const head = `<header class="matrix-masthead"><h2 class="matrix-list-title">Every Compose Material 3 token</h2><p class="matrix-facts">Compose Material 3 ${escape(coverage.compose.version)}'s component tokens, and whether the matrix measures each one. Not-applicable tokens are left out of the percentage. A token several components share is listed under each, and counted once in the totals.</p>${facts(matrix, matrix.components.flatMap(component => component.properties), matrix.components.length)}</header>`;
  return { html: `<div class="matrix matrix--list matrix--coverage">${head}${coverageLine(coverage, t, 'matrix-coverage')}${cards}${controls}${colhead}`
    + `<div class="matrix-list" data-endpoint="/api/specs/coverage/" data-rev="${LIST_REV}" data-csv="component,file,token,kind,value,status,row or reason" aria-label="Compose M3 tokens"></div><p class="matrix-empty" hidden>No token matches the search and filters.</p>${footer}</div>` };
}
