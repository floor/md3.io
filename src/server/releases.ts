import { semver } from './preview-version';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
// material's two npm releases and their current dist-tags. The server reads
// them before it listens, then refreshes them periodically.
export const RELEASES = [
  { id: 'latest', label: 'Latest', specifier: 'material', icon: 'verified' },
  // Use `material` until a newer preview dist-tag supersedes the current stable release.
  { id: 'next', label: 'Preview', specifier: 'material', icon: 'science' },
] as const;

const versions: Partial<Record<string, string>> = {};
// Without npm data, Latest can still show the installed stable version.
const installed = (() => {
  try { return (JSON.parse(readFileSync(resolve(import.meta.dir, '../../node_modules/material/package.json'), 'utf8')) as { version?: string }).version; } catch { return undefined; }
})();
// The preview's build: the last merge next.md3.io runs, material built from its next branch's tip, not npm's daily
// next tag (the owner, 2026-12-17: "the chip on md3.io should show the last merged"; "next.md3.io do not use npm tag
// next"). Read from the md3-preview marker its pages carry (next-preview.ts); the preview site sets its own.
let previewBuild: string | undefined;
const PREVIEW_ORIGIN = process.env.MD3_PREVIEW_ORIGIN || 'https://next.md3.io';
/** The material build named by a preview page's marker, `<meta name="md3-preview" content="material <version>; next <sha>">`. */
export function previewBuildOf(html: string): string | undefined {
  const version = /<meta name="md3-preview" content="material ([^;"]+);/.exec(html)?.[1];
  return version && semver.test(version) ? version : undefined;
}
/** The preview site names its own build (server.ts, from its metadata). */
export function setPreviewBuild(version: string | undefined): void {
  previewBuild = version && semver.test(version) ? version : undefined;
}
/** The version a release shows: Stable npm's latest, Preview the build next.md3.io runs (npm's next tag until it is known). */
export const releaseVersion = (id: string): string | undefined =>
  (id === 'next' ? previewBuild : undefined) ?? versions[id] ?? (id === 'latest' && installed && /^\d+\.\d+\.\d+$/.test(installed) ? installed : undefined);

/** Reads the build next.md3.io runs. Not on the preview site itself, which knows it. */
export async function refreshPreviewBuild(onChange?: () => void): Promise<void> {
  if (process.env.MD3_PREVIEW) return;
  try {
    // A query of its own each time: the page, not a copy an edge cache kept.
    const response = await fetch(`${PREVIEW_ORIGIN}/?build=${Date.now()}`, { signal: AbortSignal.timeout(8000), headers: { accept: 'text/html' } });
    if (!response.ok) return;
    const version = previewBuildOf(await response.text());
    if (!version || version === previewBuild) return;
    previewBuild = version;
    onChange?.();
  } catch {
    // Unreachable: keep the build already known.
  }
}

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

/** Refresh npm's tags every ten minutes after the startup read, and the preview's build every two minutes
 *  (next.md3.io's updater runs every two). */
export function watchReleases(onChange: () => void): void {
  setInterval(() => refreshReleases(onChange), 600_000).unref();
  setInterval(() => refreshPreviewBuild(onChange), 120_000).unref();
}
