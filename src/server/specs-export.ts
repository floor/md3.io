// Single-source derivation of Specs headline figures and provenance from the active export folder
// (totals.json + head.json + *-family.json). Every Specs page (Overview, Coverage, Matrix, and each
// component's Specs tab) reads its headline counts and export provenance from here so no two pages
// can disagree on a shared label.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { idOf, validateHead } from './specs-live';
import { exportFolder } from './specs-tokens';

const FULL_SHA_RE = /^[0-9a-f]{40}$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}/;

export interface ExportMaterialTotals {
  denominator: number;
  measured: number;
  match: number;
  candidate: number;
  differs: number;
  notYetMeasured: number;
  notMeasurable: number;
  notImplemented: number;
  acceptedDeviation: number;
  notApplicable: number;
  noValue: number;
}

export interface ExportComposeTotals {
  version?: string;
  date?: string;
  denominator: number;
  valued: number;
  match: number;
  differs: number;
  declared: number;
  candidate: number;
  notYetMeasured: number;
  notMeasurable: number;
  notImplemented: number;
  acceptedDeviation: number;
  notApplicable: number;
  noValue: number;
}

export interface ExportMeta {
  commit?: string;
  branch?: string;
  version?: string | null;
  generatedAt?: string;
  date?: string;
  commitUrl?: string;
}

export interface ExportSummary {
  material: ExportMaterialTotals;
  compose?: ExportComposeTotals;
  families?: Record<string, ExportMaterialTotals>;
  meta: ExportMeta;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNonNegInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

const commitUrlOf = (sha?: string): string | undefined =>
  sha && FULL_SHA_RE.test(sha) ? `https://github.com/floor/material/commit/${sha}` : undefined;

function parseMaterialTotals(raw: unknown): ExportMaterialTotals | null {
  if (!isRecord(raw)) return null;
  const required = ['match', 'candidate', 'differs', 'notYetMeasured', 'notMeasurable', 'notImplemented', 'acceptedDeviation', 'measured', 'denominator'] as const;
  if (required.some(k => !isNonNegInt(raw[k]))) return null;
  return {
    denominator: raw.denominator as number,
    measured: raw.measured as number,
    match: raw.match as number,
    candidate: raw.candidate as number,
    differs: raw.differs as number,
    notYetMeasured: raw.notYetMeasured as number,
    notMeasurable: raw.notMeasurable as number,
    notImplemented: raw.notImplemented as number,
    acceptedDeviation: raw.acceptedDeviation as number,
    notApplicable: isNonNegInt(raw.excludedNotApplicable) ? raw.excludedNotApplicable : 0,
    noValue: isNonNegInt(raw.excludedNoValue) ? raw.excludedNoValue : 0,
  };
}

function parseComposeTotals(raw: unknown): ExportComposeTotals | undefined {
  if (!isRecord(raw)) return undefined;
  const required = ['match', 'differs', 'declared', 'candidate', 'notYetMeasured', 'notMeasurable', 'notImplemented', 'acceptedDeviation', 'notApplicable', 'noValue', 'valued', 'denominator'] as const;
  if (required.some(k => !isNonNegInt(raw[k]))) return undefined;
  return {
    version: typeof raw.version === 'string' && raw.version.trim() ? raw.version.trim() : undefined,
    date: typeof raw.date === 'string' && ISO_DATE_RE.test(raw.date) ? raw.date.slice(0, 10) : undefined,
    denominator: raw.denominator as number,
    valued: raw.valued as number,
    match: raw.match as number,
    differs: raw.differs as number,
    declared: raw.declared as number,
    candidate: raw.candidate as number,
    notYetMeasured: raw.notYetMeasured as number,
    notMeasurable: raw.notMeasurable as number,
    notImplemented: raw.notImplemented as number,
    acceptedDeviation: raw.acceptedDeviation as number,
    notApplicable: raw.notApplicable as number,
    noValue: raw.noValue as number,
  };
}

function parseFamilies(raw: unknown): Record<string, ExportMaterialTotals> | undefined {
  if (!isRecord(raw)) return undefined;
  const families: Record<string, ExportMaterialTotals> = {};
  for (const [key, value] of Object.entries(raw)) {
    const parsed = parseMaterialTotals(value);
    if (!parsed) return undefined;
    families[idOf(key)] = parsed;
  }
  return Object.keys(families).length ? families : undefined;
}

function parseHeadMeta(dir: string): ExportMeta {
  const headPath = resolve(dir, 'head.json');
  if (!existsSync(headPath)) return {};
  try {
    const head = validateHead(JSON.parse(readFileSync(headPath, 'utf8')));
    return {
      commit: head.material.commit,
      branch: head.material.branch,
      version: head.material.version,
      generatedAt: head.generatedAt,
      date: head.generatedAt.slice(0, 10),
      commitUrl: commitUrlOf(head.material.commit),
    };
  } catch {
    return {};
  }
}

let cached: { key: string; value: ExportSummary | null } | null = null;

/** Read headline totals and provenance from `totals.json` (with `head.json` fallback for metadata)
 *  in both live and kept export folders. */
export function readExportSummary(dir: string): ExportSummary | null {
  const totalsPath = resolve(dir, 'totals.json');
  if (!existsSync(totalsPath)) return null;
  const headPath = resolve(dir, 'head.json');
  const stamp = (p: string) => {
    if (!existsSync(p)) return 'missing';
    const st = statSync(p);
    return `${st.mtimeMs}:${st.ino}:${st.size}`;
  };
  const key = `${dir}|${stamp(totalsPath)}|${stamp(headPath)}`;
  if (cached && cached.key === key) return cached.value;

  try {
    const raw = JSON.parse(readFileSync(totalsPath, 'utf8')) as Record<string, unknown>;
    const material = parseMaterialTotals(raw.totals);
    if (!material) { cached = { key, value: null }; return null; }
    const compose = parseComposeTotals(raw.compose);
    const families = parseFamilies(raw.families);
    const headMeta = parseHeadMeta(dir);
    const rawMat = isRecord(raw.material) ? raw.material : undefined;
    const commit = typeof rawMat?.commit === 'string' && FULL_SHA_RE.test(rawMat.commit) ? rawMat.commit : headMeta.commit;
    const branch = typeof rawMat?.branch === 'string' && rawMat.branch.trim() ? rawMat.branch.trim() : headMeta.branch;
    const version = rawMat && 'version' in rawMat
      ? (typeof rawMat.version === 'string' && rawMat.version.trim() ? rawMat.version.trim() : null)
      : headMeta.version;
    const generatedAt = typeof raw.generatedAt === 'string' && ISO_DATE_RE.test(raw.generatedAt) ? raw.generatedAt : headMeta.generatedAt;
    const date = generatedAt?.slice(0, 10) ?? headMeta.date;
    const value: ExportSummary = {
      material,
      compose,
      families,
      meta: { commit, branch, version, generatedAt, date, commitUrl: commitUrlOf(commit) },
    };
    cached = { key, value };
    return value;
  } catch {
    cached = { key, value: null };
    return null;
  }
}

/** Active export summary (live or kept folder). Null if no valid `totals.json` exists. */
export function exportSummary(): ExportSummary | null {
  const dir = exportFolder();
  return dir ? readExportSummary(dir) : null;
}

/** Short 7-char commit SHA from a 40-char SHA or release string. */
export const shortCommit = (value: string): string =>
  value.replace(/^([0-9a-f]{7})[0-9a-f]{33}$/i, '$1');
