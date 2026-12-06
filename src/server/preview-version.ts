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
if (import.meta.main) {
  try {
    const result = previewDecision(process.argv[2] ?? '', process.argv[3] ?? '', process.argv[4] ?? '', process.argv[5]);
    console.log([result.build ? 'build' : 'skip', result.version, result.tag, result.reason].join('\t'));
  }
  catch (error) { console.error(String(error)); process.exitCode = 1; }
}
