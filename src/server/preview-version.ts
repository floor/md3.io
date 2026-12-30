import { fetchAddonsNext, materialSha, readPreviewState, refreshMaterialRecord, replacePreviewState } from '../../scripts/material-next-ref';

/** Strict SemVer: reject registry text before it becomes an install argument. */
export const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
export function previewDecision(next: string, latest: string, sha: string, recorded = '') {
  if (!semver.test(next) || !semver.test(latest)) throw new Error('npm returned an invalid material version');
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('origin/next returned an invalid commit');
  const tag = semver.exec(next)?.[4] && Bun.semver.order(next, latest) > 0 ? 'next' : 'latest';
  const version = tag === 'next' ? next : latest;
  const [recordedVersion, recordedSha, ...extra] = recorded.trim().split('\n');
  const build = version !== recordedVersion || sha !== recordedSha || extra.length > 0;
  return { build, version, tag, reason: build ? 'material or md3.io next changed' : 'material and md3.io next are already running' };
}
export function sourcePreviewVersion(version: string, commit: string): string {
  return `${version}${version.includes('+') ? '.' : '+'}${materialSha(commit).slice(0, 8)}`;
}

export function previewSourceDecision(commit: string, site: string, recorded = ''): boolean {
  const pair = `${materialSha(commit)}\n${materialSha(site)}`;
  return recorded !== pair && recorded !== `${pair}\n`;
}

export const HOURLY_RETRY_MS = 60 * 60 * 1000;
const failurePattern = /^([0-9a-f]{40})\t(material-source)\t([0-9]{1,22})(?:\t([1-9][0-9]{0,5})\t([0-9]{1,16}))?\n(?![\s\S])/;
export function parseSourceFailure(text: string) {
  const match = failurePattern.exec(text);
  if (!match) throw new Error('Invalid material failure marker.');
  return {
    sha: match[1]!,
    phase: match[2]!,
    dispatchMtime: BigInt(match[3]! ),
    count: match[4] ? Number(match[4]) : 1,
    lastFailedMs: match[5] ? Number(match[5]) : 0,
  };
}

function readSourceFailure(file: string) {
  const state = readPreviewState(file, 160);
  if (state) return parseSourceFailure(state.contents);
}

export function writeSourceFailure(
  file: string,
  sha: string,
  phase: string,
  dispatchMtime: string,
  nowMs = Date.now(),
): { count: number; shouldAlert: boolean } {
  const prev = readSourceFailure(file);
  const count = prev && prev.sha === sha ? prev.count + 1 : 1;
  const contents = `${sha}\t${phase}\t${dispatchMtime}\t${count}\t${Math.trunc(nowMs)}\n`;
  parseSourceFailure(contents);
  replacePreviewState(file, contents, readSourceFailure);
  return { count, shouldAlert: count >= 2 };
}

export function shouldBlockSourceFailure(
  failure: ReturnType<typeof parseSourceFailure> | undefined,
  sha: string,
  mtimeNs: bigint | undefined,
  { allowHourlyRetry = false, nowMs = Date.now(), retryIntervalMs = HOURLY_RETRY_MS } = {},
): string {
  if (!failure || failure.sha !== sha || mtimeNs === undefined || mtimeNs > failure.dispatchMtime) {
    return '';
  }
  if (allowHourlyRetry && nowMs - failure.lastFailedMs >= retryIntervalMs) {
    return '';
  }
  return failure.phase;
}

function sourceDecision(
  file: string,
  failureFile: string,
  clone: string,
  head: string,
  site: string,
  record: string,
  dryRun: boolean,
  allowHourlyRetry = false,
): string {
  const input = refreshMaterialRecord(file, clone, head, dryRun);
  if (!input) throw new Error('The material revision was not recorded.');
  const build = previewSourceDecision(input.sha, site, record);
  const failure = readSourceFailure(failureFile);
  // Compare with the dispatch that was attempted. A dispatch arriving during a
  // failed build is already newer even if it arrived before the marker was written.
  // On the hourly check (allowHourlyRetry), retry at most once an hour.
  const reason = shouldBlockSourceFailure(failure, input.sha, input.mtimeNs, { allowHourlyRetry });
  return [build && !reason ? 'build' : 'skip', input.sha, input.mtimeNs ?? '', reason].join('\t');
}

const addonsFailurePattern = /^([0-9a-f]{40})\t(addons-source|candidate-build|candidate-health)\t([0-9a-f]{40})\t([a-zA-Z0-9.+-]{1,128})\n(?![\s\S])/;

function parseAddonsFailure(text: string) {
  const match = addonsFailurePattern.exec(text);
  if (!match || !semver.test(match[4]!) && !/^[0-9a-f]{40}$/.test(match[4]!)) {
    throw new Error('Invalid material-addons failure marker.');
  }
  return { sha: match[1], phase: match[2], site: match[3], material: match[4] };
}

function readAddonsFailure(file: string) {
  const state = readPreviewState(file, 256);
  if (state) return parseAddonsFailure(state.contents);
}

export function writeAddonsFailure(file: string, sha: string, phase: string, site: string, material: string): void {
  const contents = `${sha}\t${phase}\t${site}\t${material}\n`;
  parseAddonsFailure(contents);
  replacePreviewState(file, contents, readAddonsFailure);
}

export function addonsFailurePhase(file: string, sha: string, site: string, material: string): string {
  const failure = readAddonsFailure(file);
  // A different peer can fix a failed add-ons build. A site change can also
  // make a previously incompatible add-ons package usable.
  if (failure?.sha === sha && failure.material === material
    && (failure.phase === 'addons-source' || failure.site === site)) return failure.phase!;
  return '';
}

if (import.meta.main) {
  try {
    const [mode, file, ...args] = process.argv.slice(2);
    if (mode === 'source') {
      const [failure, clone, head, site, record = '', dryRun] = args;
      if (!file || !failure || !clone || !head || !site) throw new Error('Expected material state files, clone and both SHAs.');
      console.log(sourceDecision(file, failure, clone, head, site, record, dryRun === '1', process.env.PREVIEW_HOURLY_RETRY === '1'));
      process.exit(0);
    }
    if (mode === 'addons') {
      const [clone, head, dryRun] = args;
      if (!file || !clone || !head) throw new Error('Expected add-ons state file, clone and SHA.');
      const input = refreshMaterialRecord(file, clone, head, dryRun === '1', fetchAddonsNext);
      if (!input) throw new Error('The material-addons revision was not recorded.');
      console.log(input.sha);
      process.exit(0);
    }
    if (mode === 'addons-failure') {
      const [sha, site, material] = args;
      if (!file || !sha || !site || !material) throw new Error('Expected add-ons failure file, add-ons SHA, site SHA and material identity.');
      console.log(addonsFailurePhase(file, sha, site, material));
      process.exit(0);
    }
    if (mode === 'addons-failed') {
      const [sha, phase, site, material] = args;
      if (!file || !sha || !phase || !site || !material) throw new Error('Expected add-ons failure file, add-ons SHA, phase, site SHA and material identity.');
      writeAddonsFailure(file, sha, phase, site, material);
      process.exit(0);
    }
    if (mode === 'source-failed') {
      const [sha, phase, dispatchMtime] = args;
      if (!file || !sha || !phase || !dispatchMtime) throw new Error('Expected failure file, material SHA, phase and dispatch mtime.');
      const res = writeSourceFailure(file, sha, phase, dispatchMtime);
      console.log(`${res.count}\t${res.shouldAlert ? 'alert' : 'ok'}`);
      process.exit(0);
    }
    const result = previewDecision(process.argv[2] ?? '', process.argv[3] ?? '', process.argv[4] ?? '', process.argv[5]);
    console.log([result.build ? 'build' : 'skip', result.version, result.tag, result.reason].join('\t'));
  }
  catch (error) { console.error(String(error)); process.exitCode = 1; }
}
