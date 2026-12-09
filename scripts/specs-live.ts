// Pull live, unreviewed M3 token exports for the local dev server only.
// Syncs MD3IO_SPECS_LIVE_SOURCE into .specs-live/incoming/, validates head.json and per-file sha256,
// stages only head.json + listed files, and atomically swaps .specs-live/current/.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { copyFile, mkdir, rename, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validateTokenExport, type LiveHead } from '../src/server/specs-live';
import { directoryTokens, tokenCoverage } from '../src/server/specs-tokens';

const defaultRoot = resolve(import.meta.dir, '..');

export interface PullResult {
  status: 'updated' | 'unchanged' | 'failed';
  head?: LiveHead;
  files?: number;
  tokens?: number;
  countWarnings?: string[];
  reason?: string;
}

export interface PullOptions {
  source: string;
  root?: string;
  log?: (line: string) => void;
}

const bundleDigest = (dir: string, names: string[], exact: boolean): string | null => {
  if (!existsSync(dir)) return null;
  const expected = [...names].sort();
  if (exact) {
    const actual = readdirSync(dir).sort();
    if (actual.length !== expected.length || actual.some((name, i) => name !== expected[i])) return null;
  }
  const hash = createHash('sha256');
  for (const name of expected) {
    const filePath = resolve(dir, name);
    if (!existsSync(filePath)) return null;
    hash.update(name);
    hash.update('\0');
    hash.update(readFileSync(filePath));
    hash.update('\0');
  }
  return hash.digest('hex');
};

async function runRsync(source: string, dest: string): Promise<void> {
  const normalizedSource = source.endsWith('/') ? source : `${source}/`;
  const normalizedDest = dest.endsWith('/') ? dest : `${dest}/`;
  const child = Bun.spawn(['rsync', '-a', '--checksum', '--delete', normalizedSource, normalizedDest], {
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  if (code !== 0) {
    const detail = (stderr || stdout).trim().split('\n')[0] || `exit ${code}`;
    throw new Error(`rsync failed (${code}): ${detail}`);
  }
}

async function swapCurrent(incomingDir: string, baseDir: string, currentDir: string, names: string[]): Promise<void> {
  const stamp = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const stagingDir = resolve(baseDir, `staging-${stamp}`);
  const previousDir = resolve(baseDir, `previous-${stamp}`);
  await mkdir(stagingDir, { recursive: true });
  for (const name of names) {
    await copyFile(resolve(incomingDir, name), resolve(stagingDir, name));
  }
  const hadCurrent = existsSync(currentDir);
  try {
    if (hadCurrent) await rename(currentDir, previousDir);
    await rename(stagingDir, currentDir);
  } catch (error) {
    if (hadCurrent && !existsSync(currentDir) && existsSync(previousDir)) {
      await rename(previousDir, currentDir).catch(() => {});
    }
    await rm(stagingDir, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
  if (hadCurrent) await rm(previousDir, { recursive: true, force: true }).catch(() => {});
}

function compareCoverageCounts(currentDir: string, head: LiveHead): string[] {
  const cov = tokenCoverage(directoryTokens(currentDir), 'material');
  const checks: [string, number, number][] = [
    ['denominator', head.counts.denominator, cov.total],
    ['match', head.counts.match, cov.match],
    ['candidate', head.counts.candidate, cov.candidate],
    ['differs', head.counts.differs, cov.differs],
    ['notYetMeasured', head.counts.notYetMeasured, cov.notYetMeasured],
    ['notImplemented', head.counts.notImplemented, cov.notImplemented],
    ['notMeasurable', head.counts.notMeasurable, cov.notMeasurable],
    ['notApplicable', head.counts.notApplicable, cov.notApplicable],
    ['acceptedDeviation', head.counts.acceptedDeviation ?? 0, cov.acceptedDeviation],
  ];
  return checks
    .filter(([, expected, actual]) => expected !== actual)
    .map(([field, expected, actual]) => `${field}: head=${expected} md3.io=${actual}`);
}

export async function pullSpecsLive(options: PullOptions): Promise<PullResult> {
  const root = options.root ?? defaultRoot;
  const log = options.log ?? ((line: string) => console.log(line));
  const baseDir = resolve(root, '.specs-live');
  const incomingDir = resolve(baseDir, 'incoming');
  const currentDir = resolve(baseDir, 'current');
  await mkdir(incomingDir, { recursive: true });

  try {
    await runRsync(options.source, incomingDir);
    const validated = validateTokenExport(incomingDir);
    const keepNames = ['head.json', ...validated.head.files.map(file => file.name)];
    const incomingHash = bundleDigest(incomingDir, keepNames, false);
    const currentHash = bundleDigest(currentDir, keepNames, true);
    const shortSha = validated.head.material.commit.slice(0, 7);

    if (currentHash && incomingHash === currentHash) {
      log(`specs:live unchanged (${shortSha}, ${validated.head.generatedAt}, ${validated.files} files, ${validated.tokens} tokens)`);
      return { status: 'unchanged', head: validated.head, files: validated.files, tokens: validated.tokens };
    }

    await swapCurrent(incomingDir, baseDir, currentDir, keepNames);
    log(`specs:live updated: material ${shortSha} at ${validated.head.generatedAt} (${validated.files} files, ${validated.tokens} tokens)`);

    const countWarnings = compareCoverageCounts(currentDir, validated.head);
    if (countWarnings.length) {
      log(`specs:live warning: tokenCoverage differs from head.json (${countWarnings.join(', ')})`);
    } else {
      log('specs:live counts agree with head.json');
    }

    return { status: 'updated', head: validated.head, files: validated.files, tokens: validated.tokens, countWarnings };
  } catch (error) {
    const reason = (error instanceof Error ? error.message : String(error)).replace(/\s+/g, ' ').trim();
    log(`specs:live failed: ${reason}`);
    return { status: 'failed', reason };
  }
}

async function main() {
  const source = process.env.MD3IO_SPECS_LIVE_SOURCE?.trim();
  if (!source) {
    console.error('Set MD3IO_SPECS_LIVE_SOURCE to an rsync source (user@host:path/ or a local folder).');
    process.exit(1);
  }
  const once = process.argv.includes('--once');
  const rawInterval = process.env.MD3IO_SPECS_LIVE_INTERVAL;
  const intervalSeconds = rawInterval ? Number(rawInterval) : 120;
  if (!once && (!Number.isFinite(intervalSeconds) || intervalSeconds <= 0)) {
    console.error(`Invalid MD3IO_SPECS_LIVE_INTERVAL: ${rawInterval}`);
    process.exit(1);
  }

  const first = await pullSpecsLive({ source });
  if (once) {
    if (first.status === 'failed') process.exit(1);
    return;
  }

  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await pullSpecsLive({ source });
    } finally {
      running = false;
    }
  }, intervalSeconds * 1000);
}

if (import.meta.main) await main();
