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
/** Whether version a comes after version b in semver order: a release after its own prereleases. */
export function isNewer(a: string, b: string): boolean {
  const parse = (version: string) => { const [core = '', pre] = version.split(/-(.*)/s); return { core: core.split('.').map(Number), pre: pre?.split('.') }; };
  const x = parse(a), y = parse(b);
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return (x.core[i] ?? 0) > (y.core[i] ?? 0);
  if (!x.pre || !y.pre) return !x.pre && !!y.pre;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i], q = y.pre[i];
    if (p === q) continue;
    if (p === undefined || q === undefined) return q === undefined;
    const numeric = /^\d+$/.test(p) && /^\d+$/.test(q);
    return numeric ? Number(p) > Number(q) : p > q;
  }
  return false;
}

/** The releases a reader can choose: Preview only while npm's next is ahead of latest (after 3.17.0 shipped, next
 * still named 3.17.0-next.11; the owner, 2026-12-04). Until npm answers, both, as before. */
export const offeredReleases = () => RELEASES.filter(({ id }) => id !== 'next' || !versions.next || !versions.latest || isNewer(versions.next, versions.latest));

/** Reads npm's tags now, then every ten minutes. */
export function watchReleases(): void {
  void refresh();
  setInterval(() => void refresh(), 600_000).unref();
}
