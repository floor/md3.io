import { semver } from './preview-version';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
// material's two npm releases, and the version each dist-tag points to now. npm is asked by the running server only
// (server.ts), in the background: until it answers, or when it can't, a release has no version number.
export const RELEASES = [
  { id: 'latest', label: 'Latest', specifier: 'material', icon: 'verified' },
  { id: 'next', label: 'Preview', specifier: 'material@next', icon: 'science' },
] as const;

const versions: Partial<Record<string, string>> = {};
// Until npm answers (a page served just after a restart), Latest is the installed material when it is a stable
// release: the chip keeps its number (the owner, 2026-12-05).
const installed = (() => {
  try { return (JSON.parse(readFileSync(resolve(import.meta.dir, '../../node_modules/material/package.json'), 'utf8')) as { version?: string }).version; } catch { return undefined; }
})();
/** The version npm installs for a release, when known. */
export const releaseVersion = (id: string): string | undefined =>
  versions[id] ?? (id === 'latest' && installed && /^\d+\.\d+\.\d+$/.test(installed) ? installed : undefined);

export async function refreshReleases(): Promise<void> {
  try {
    const response = await fetch('https://registry.npmjs.org/-/package/material/dist-tags', { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;
    const tags = await response.json() as Record<string, unknown>;
    for (const { id } of RELEASES) {
      const version = tags[id];
      if (typeof version === 'string' && /^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) versions[id] = version;
    }
  } catch { /* Offline: the numbers already known stay. */ }
}
/** Whether version a comes after version b in semver order: a release after its own prereleases. */
export function isNewer(a: string, b: string): boolean {
  return semver.test(a) && semver.test(b) && Bun.semver.order(a, b) > 0;
}

/** The releases a reader can choose: both, always (the owner, 2026-12-05: "do not remove the preview"). */
export const offeredReleases = () => RELEASES;

/** Reads npm's tags now, then every ten minutes. */
export function watchReleases(): void {
  void refreshReleases();
  setInterval(() => void refreshReleases(), 600_000).unref();
}

/** A home-only link inside the existing release visibility rules. */
export function previewSiteLink(next = releaseVersion('next'), latest = releaseVersion('latest')): string {
  return next && latest && isNewer(next, latest)
    ? '<div class="doc-install__release" data-release="next"><a class="text-link" href="https://next.md3.io/">See the site on this version</a></div>' : '';
}
