/** Strict SemVer: reject registry text before it becomes an install argument. */
export const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
export function previewDecision(next: string, latest: string, recorded = ''): { build: boolean; reason: string } {
  if (!semver.test(next) || !semver.test(latest)) throw new Error('npm returned an invalid material version');
  if (!semver.exec(next)?.[4]) return { build: false, reason: 'next is not a prerelease' };
  if (Bun.semver.order(next, latest) <= 0) return { build: false, reason: 'next is not newer than latest' };
  if (next === recorded.trim()) return { build: false, reason: 'next is already running' };
  return { build: true, reason: `build material@${next}` };
}
if (import.meta.main) {
  try { const result = previewDecision(process.argv[2] ?? '', process.argv[3] ?? '', process.argv[4]); console.log(`${result.build ? 'build' : 'skip'}: ${result.reason}`); }
  catch (error) { console.error(String(error)); process.exitCode = 1; }
}
