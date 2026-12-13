import { semver } from './preview-version';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
// material's two npm releases and their current dist-tags. The server reads
// them before it listens, then refreshes them periodically.
export const RELEASES = [
  { id: 'latest', label: 'Latest', specifier: 'material', icon: 'verified' },
  { id: 'next', label: 'Preview', specifier: 'material@next', icon: 'science' },
] as const;

const versions: Partial<Record<string, string>> = {};
// Without npm data, Latest can still show the installed stable version.
const installed = (() => {
  try { return (JSON.parse(readFileSync(resolve(import.meta.dir, '../../node_modules/material/package.json'), 'utf8')) as { version?: string }).version; } catch { return undefined; }
})();
/** The version npm installs for a release, when known. */
export const releaseVersion = (id: string): string | undefined =>
  versions[id] ?? (id === 'latest' && installed && /^\d+\.\d+\.\d+$/.test(installed) ? installed : undefined);

export async function refreshReleases(onChange?: () => void): Promise<void> {
  let changed = false;
  try {
    const response = await fetch('https://registry.npmjs.org/-/package/material/dist-tags', { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;
    const tags = await response.json() as Record<string, unknown>;
    for (const { id } of RELEASES) {
      const version = tags[id];
      if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) continue;
      changed ||= version !== releaseVersion(id);
      versions[id] = version;
    }
  } catch {
    // Offline: keep the numbers already known.
    return;
  }
  if (changed) onChange?.();
}
/** Whether version a comes after version b in semver order: a release after its own prereleases. */
export function isNewer(a: string, b: string): boolean {
  return semver.test(a) && semver.test(b) && Bun.semver.order(a, b) > 0;
}

/** The releases a reader can choose: both, always (the owner, 2026-12-05: "do not remove the preview"). */
export const offeredReleases = () => RELEASES;

/** Refresh npm's tags every ten minutes after the startup read. */
export function watchReleases(onChange: () => void): void {
  setInterval(() => refreshReleases(onChange), 600_000).unref();
}
