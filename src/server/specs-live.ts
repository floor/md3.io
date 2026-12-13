// Pure validation for live M3 token export folders (.specs-live/incoming -> .specs-live/current).
// head.json schema 1 or 2 (2 adds counts.acceptedDeviation): material commit/branch, generatedAt (ISO UTC), m3Snapshot, counts, and per-file sha256.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

export interface LiveHeadCounts {
  denominator: number;
  measured: number;
  match: number;
  candidate: number;
  differs: number;
  notYetMeasured: number;
  notMeasurable: number;
  notImplemented: number;
  notApplicable: number;
  /** Head schema 2 only: in the denominator, accounted for, but not measured. */
  acceptedDeviation?: number;
  /** Outside denominator: tokens with no M3 value. */
  noValue?: number;
  /** Only when head.json carries it; never invented. */
  total?: number;
}

export interface LiveHeadFile {
  name: string;
  sha256: string;
}

export interface LiveHead {
  schema: 1 | 2;
  material: { commit: string; branch: string; version?: string | null };
  generatedAt: string;
  m3Snapshot: string;
  counts: LiveHeadCounts;
  files: LiveHeadFile[];
}

export interface ValidatedTokenExport {
  head: LiveHead;
  files: number;
  tokens: number;
  rawTokens: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const FULL_SHA_RE = /^[0-9a-f]{40}$/i;
const SHA256_RE = /^[0-9a-f]{64}$/i;
const ISO_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

const COUNT_KEYS = [
  'denominator',
  'measured',
  'match',
  'candidate',
  'differs',
  'notYetMeasured',
  'notMeasurable',
  'notImplemented',
  'notApplicable',
] as const;

/** Validate head.json (schema 1 or 2) in one place. Schema 2 adds counts.acceptedDeviation. */
export function validateHead(raw: unknown): LiveHead {
  if (!isRecord(raw)) throw new Error('Invalid head.json: expected an object');
  if (raw.schema !== 1 && raw.schema !== 2) throw new Error(`Invalid head.json: schema must be 1 or 2 (got ${JSON.stringify(raw.schema)})`);
  const schema = raw.schema;

  if (!isRecord(raw.material)) throw new Error('Invalid head.json: material must be an object');
  if (typeof raw.material.commit !== 'string' || !FULL_SHA_RE.test(raw.material.commit)) {
    throw new Error(`Invalid head.json: material.commit must be a 40-char hex sha (got ${JSON.stringify(raw.material.commit)})`);
  }
  if (typeof raw.material.branch !== 'string' || raw.material.branch.trim().length === 0) {
    throw new Error('Invalid head.json: material.branch must be a non-empty string');
  }

  if (raw.material.version !== undefined && raw.material.version !== null && (typeof raw.material.version !== 'string' || !raw.material.version.trim())) {
    throw new Error('Invalid head.json: material.version must be a non-empty string or null');
  }

  if (typeof raw.generatedAt !== 'string' || !ISO_UTC_RE.test(raw.generatedAt) || Number.isNaN(Date.parse(raw.generatedAt))) {
    throw new Error(`Invalid head.json: generatedAt must be an ISO UTC timestamp (got ${JSON.stringify(raw.generatedAt)})`);
  }
  if (typeof raw.m3Snapshot !== 'string' || raw.m3Snapshot.trim().length === 0) {
    throw new Error('Invalid head.json: m3Snapshot must be a non-empty string');
  }

  if (!isRecord(raw.counts)) throw new Error('Invalid head.json: counts must be an object');
  const counts = {} as Record<typeof COUNT_KEYS[number], number>;
  for (const key of COUNT_KEYS) {
    const value = raw.counts[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new Error(`Invalid head.json: counts.${key} must be a non-negative integer`);
    }
    counts[key] = value;
  }
  if (counts.measured !== counts.match + counts.candidate + counts.differs) {
    throw new Error(`Invalid head.json: counts.measured (${counts.measured}) must equal match + candidate + differs (${counts.match + counts.candidate + counts.differs})`);
  }
  const resultCounts = counts as LiveHeadCounts;
  if (schema === 2) {
    const acceptedDeviation = raw.counts.acceptedDeviation;
    if (typeof acceptedDeviation !== 'number' || !Number.isInteger(acceptedDeviation) || acceptedDeviation < 0) {
      throw new Error('Invalid head.json: counts.acceptedDeviation must be a non-negative integer');
    }
    resultCounts.acceptedDeviation = acceptedDeviation;
    const denominator = counts.measured + counts.notYetMeasured + counts.notMeasurable + counts.notImplemented + acceptedDeviation;
    if (counts.denominator !== denominator) {
      throw new Error(`Invalid head.json: counts.denominator (${counts.denominator}) must equal measured + notYetMeasured + notMeasurable + notImplemented + acceptedDeviation (${denominator})`);
    }
    if ('total' in raw.counts) {
      const total = raw.counts.total;
      if (typeof total !== 'number' || !Number.isInteger(total) || total < 0) {
        throw new Error('Invalid head.json: counts.total must be a non-negative integer');
      }
      resultCounts.total = total;
      // counts.noValue (2026-12-10, additive) sits outside the denominator like notApplicable; a total may include it.
      const noValue = typeof raw.counts.noValue === 'number' && Number.isInteger(raw.counts.noValue) && raw.counts.noValue >= 0 ? raw.counts.noValue : 0;
      if (total !== counts.denominator + counts.notApplicable && total !== counts.denominator + counts.notApplicable + noValue) {
        throw new Error(`Invalid head.json: counts.total (${total}) must equal denominator + notApplicable (${counts.denominator + counts.notApplicable})${noValue ? ` or that + noValue (${counts.denominator + counts.notApplicable + noValue})` : ''}`);
      }
    }
  }

  if (!Array.isArray(raw.files) || raw.files.length === 0) {
    throw new Error('Invalid head.json: files must be a non-empty array');
  }
  const seenNames = new Set<string>();
  const files: LiveHeadFile[] = [];
  for (let i = 0; i < raw.files.length; i++) {
    const entry = raw.files[i];
    if (!isRecord(entry)) throw new Error(`Invalid head.json: files[${i}] must be an object`);
    const { name, sha256 } = entry;
    if (typeof name !== 'string' || name.length === 0 || name === 'head.json' || name.includes('/') || name.includes('\\') || name.includes('..') || !name.endsWith('.json')) {
      throw new Error(`Invalid head.json: files[${i}].name must be a plain .json file name (got ${JSON.stringify(name)})`);
    }
    if (seenNames.has(name)) throw new Error(`Invalid head.json: duplicate file name ${name}`);
    if (typeof sha256 !== 'string' || !SHA256_RE.test(sha256)) {
      throw new Error(`Invalid head.json: files[${i}].sha256 for ${name} must be a 64-char hex sha256`);
    }
    seenNames.add(name);
    files.push({ name, sha256 });
  }

  return {
    schema,
    material: { commit: raw.material.commit, branch: raw.material.branch, ...(raw.material.version !== undefined ? { version: raw.material.version as string | null } : {}) },
    generatedAt: raw.generatedAt,
    m3Snapshot: raw.m3Snapshot,
    counts: resultCounts,
    files,
  };
}

// M3's component slugs (the export's) where md3.io's id differs; the rest drop a final "s" or match as they are.
const M3_TO_ID: Record<string, string> = {
  'date-pickers': 'datepicker', 'time-pickers': 'timepicker', 'floating-action-button': 'fab', 'progress-indicators': 'progress',
  'radio-button': 'radios', chips: 'chips', tabs: 'tabs', 'scroll-fields': 'scroll-fields',
};
export const idOf = (slug: string) => M3_TO_ID[slug] ?? slug.replace(/s$/, '');

const parseJsonBuffer = (bytes: Buffer, label: string): unknown => {
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid JSON in ${label}: ${detail}`);
  }
};

/** Validate a token export directory (head.json + every listed file's sha256 and token shape). */
export function validateTokenExport(dir: string): ValidatedTokenExport {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new Error(`Export directory does not exist: ${dir}`);
  const headPath = resolve(dir, 'head.json');
  if (!existsSync(headPath)) throw new Error('Missing head.json');
  const head = validateHead(parseJsonBuffer(readFileSync(headPath), 'head.json'));

  let rawTokens = 0;
  const uniquePairs = new Set<string>();

  for (const { name, sha256 } of head.files) {
    const filePath = resolve(dir, name);
    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      throw new Error(`Missing listed export file: ${name}`);
    }
    const bytes = readFileSync(filePath);
    const actualSha = createHash('sha256').update(bytes).digest('hex');
    if (actualSha !== sha256.toLowerCase()) {
      throw new Error(`sha256 mismatch for ${name}: expected ${sha256.toLowerCase()}, got ${actualSha}`);
    }

    const data = parseJsonBuffer(bytes, name);
    if (!isRecord(data)) throw new Error(`Invalid export ${name}: expected an object`);
    // totals.json (2026-12-09) carries the unique-token totals across the family files, not tokens.
    if (name === 'totals.json') {
      if (!isRecord(data.totals)) throw new Error('Invalid totals.json: totals must be an object');
      continue;
    }
    if (typeof data.schema !== 'number' || !Number.isFinite(data.schema)) {
      throw new Error(`Invalid export ${name}: numeric schema is required`);
    }
    if (!Array.isArray(data.tokens)) {
      throw new Error(`Invalid export ${name}: tokens array is required`);
    }
    for (let i = 0; i < data.tokens.length; i++) {
      const token = data.tokens[i];
      if (!isRecord(token)) throw new Error(`Invalid token in ${name}[${i}]: expected an object`);
      if (typeof token.key !== 'string' || token.key.length === 0) {
        throw new Error(`Invalid token in ${name}[${i}]: string key is required`);
      }
      const hasComponents = Array.isArray(token.components) && token.components.length > 0 && token.components.every(c => typeof c === 'string' && c.length > 0);
      const hasComponent = typeof token.component === 'string' && token.component.length > 0;
      if (!hasComponents && !hasComponent) {
        throw new Error(`Invalid token in ${name}[${i}] (${token.key}): component or components is required`);
      }
      if (!isRecord(token.implementations)) {
        throw new Error(`Invalid token in ${name}[${i}] (${token.key}): implementations object is required`);
      }
      const owners = hasComponents ? (token.components as string[]) : [token.component as string];
      for (const owner of owners) uniquePairs.add(`${idOf(owner)}:${token.key}`);
      rawTokens++;
    }
  }

  return { head, files: head.files.length, tokens: uniquePairs.size, rawTokens };
}
