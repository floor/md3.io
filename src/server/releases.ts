import { semver } from './preview-version';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
// Stable comes from npm; Preview names the build running on next.md3.io.
// Read npm before listening; load the remote preview in the background.
export const RELEASES = [
  { id: 'latest', label: 'Latest', specifier: 'material', icon: 'verified' },
  { id: 'next', label: 'Preview', specifier: 'material@next', icon: 'science' },
] as const;

const versions: Partial<Record<string, string>> = {};
let deployedPreview: string | undefined;
// Without npm data, Latest can still show the installed stable version.
const installed = (() => {
  try { return (JSON.parse(readFileSync(resolve(import.meta.dir, '../../node_modules/material/package.json'), 'utf8')) as { version?: string }).version; } catch { return undefined; }
})();
/** The stable npm version or deployed preview version, when known. */
export const releaseVersion = (id: string): string | undefined =>
  versions[id] ?? (id === 'latest' && installed && /^\d+\.\d+\.\d+$/.test(installed) ? installed : undefined);

/** Read only the preview identity marker, independent of the page's visible text. */
export async function parsePreviewVersion(html: string): Promise<string | undefined> {
  let version: string | undefined;
  await new HTMLRewriter().on('meta[name="md3-preview"]', {
    element(element) {
      const candidate = /^material ([^;]+); next [^;]+$/.exec(element.getAttribute('content') ?? '')?.[1];
      if (candidate && semver.test(candidate)) version ??= candidate;
    },
  }).transform(new Response(html)).text();
  return version;
}

/** A bounded read of the running preview; failures preserve the cached version. */
export async function fetchPreviewVersion(fetcher: typeof fetch = fetch): Promise<string | undefined> {
  try {
    const response = await fetcher('https://next.md3.io/', { signal: AbortSignal.timeout(5000) });
    if (response.ok) return await parsePreviewVersion(await response.text());
  } catch { /* Offline, timed out, or unreadable: keep the last known value. */ }
  return undefined;
}

export async function refreshPreviewRelease(onChange?: () => void, fetcher: typeof fetch = fetch): Promise<void> {
  const preview = await fetchPreviewVersion(fetcher);
  if (!preview) return;
  deployedPreview = preview;
  const changed = preview !== releaseVersion('next');
  versions.next = preview;
  if (changed) onChange?.();
}

/** null skips the remote preview read during startup; a local version avoids self-fetches. */
export async function refreshReleases(onChange?: () => void, fetcher: typeof fetch = fetch, localPreview?: string | null): Promise<void> {
  const [preview, tags] = await Promise.all([
    localPreview === undefined ? fetchPreviewVersion(fetcher) : Promise.resolve(localPreview ?? undefined),
    (async () => {
      try {
        const response = await fetcher('https://registry.npmjs.org/-/package/material/dist-tags', { signal: AbortSignal.timeout(5000) });
        if (response.ok) {
          const tags: unknown = await response.json();
          if (tags && typeof tags === 'object') return tags as Record<string, unknown>;
        }
      } catch { /* Offline: keep the numbers already known. */ }
      return {} as Record<string, unknown>;
    })(),
  ]);
  if (preview && semver.test(preview)) deployedPreview = preview;
  let changed = false;
  for (const { id } of RELEASES) {
    const version = id === 'next' ? deployedPreview ?? tags.next ?? versions.next : tags.latest;
    if (typeof version !== 'string' || !semver.test(version)) continue;
    changed ||= version !== releaseVersion(id);
    versions[id] = version;
  }
  if (changed) onChange?.();
}
/** Whether version a comes after version b in semver order: a release after its own prereleases. */
export function isNewer(a: string, b: string): boolean {
  return semver.test(a) && semver.test(b) && Bun.semver.order(a, b) > 0;
}

/** The releases a reader can choose: both, always (the owner, 2026-12-05: "do not remove the preview"). */
export const offeredReleases = () => RELEASES;

/** Refresh release versions every ten minutes after the startup read. */
export function watchReleases(onChange: () => void, localPreview?: string): void {
  setInterval(() => refreshReleases(onChange, fetch, localPreview), 600_000).unref();
}
