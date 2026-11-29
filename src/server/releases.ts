// material's two npm releases, and the version each dist-tag points to now. npm is asked by the running server only
// (server.ts), in the background: until it answers, or when it can't, a release has no version number.
export const RELEASES = [
  { id: 'latest', label: 'Latest', specifier: 'material', icon: 'verified' },
  { id: 'next', label: 'Preview', specifier: 'material@next', icon: 'science' },
] as const;

const versions: Partial<Record<string, string>> = {};
/** The version npm installs for a release, when known. */
export const releaseVersion = (id: string): string | undefined => versions[id];

async function refresh(): Promise<void> {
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
/** Reads npm's tags now, then every ten minutes. */
export function watchReleases(): void {
  void refresh();
  setInterval(() => void refresh(), 600_000).unref();
}
