import { materialSha, readMaterialState } from '../../scripts/material-next-ref';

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

if (import.meta.main) {
  try {
    if (process.argv[2] === 'source') {
      const [, , , file, site, record] = process.argv;
      if (!file || !site) throw new Error('Expected the material state file and md3.io SHA.');
      const sha = readMaterialState(file);
      if (sha) console.log([previewSourceDecision(sha, site, record) ? 'build' : 'skip', sha].join('\t'));
      else console.log('npm');
      process.exit(0);
    }
    const result = previewDecision(process.argv[2] ?? '', process.argv[3] ?? '', process.argv[4] ?? '', process.argv[5]);
    console.log([result.build ? 'build' : 'skip', result.version, result.tag, result.reason].join('\t'));
  }
  catch (error) { console.error(String(error)); process.exitCode = 1; }
}
