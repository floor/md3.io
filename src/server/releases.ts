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
/**
 * Where a site reads the other one's version. The two published sites share a server, so each asks the other there, on
 * the port its ecosystem file names: through the public address, a read every two minutes counted as some 1,440 visits
 * a day between them (the owner, 2026-12-30: "our own scripts must not be counted in md3.io's Cloudflare analytics").
 * Any other server (a dev server, a test, a check) reads neither site, unless it names an address; npm's tags stand in.
 */
export function otherSiteOrigin(env: Record<string, string | undefined>): string | undefined {
  const named = env.MD3_PREVIEW ? env.MD3_PRODUCTION_ORIGIN : env.MD3_PREVIEW_ORIGIN;
  if (named) return named;
  if (env.NODE_ENV !== 'production' || env.MD3_LIVE_RELOAD_PORT) return undefined;
  if (env.MD3_PREVIEW) return env.PORT === '4301' ? 'http://127.0.0.1:4300' : undefined;
  return env.PORT === '4300' ? 'http://127.0.0.1:4301' : undefined;
}
const OTHER_ORIGIN = otherSiteOrigin(process.env);
/** The material build named by a preview page's marker, `<meta name="md3-preview" content="material <version>; next <sha>">`. */
export function previewBuildOf(html: string): string | undefined {
  const version = /<meta name="md3-preview" content="material ([^;"]+);/.exec(html)?.[1];
  return version && semver.test(version) ? version : undefined;
}
/** The preview site names its own build (server.ts, from its metadata). */
export function setPreviewBuild(version: string | undefined): void {
  previewBuild = version && semver.test(version) ? version : undefined;
}
/**
 * The number a preview build shows beside the stable release. material's next branch is the minor after it, but its
 * package.json says so only once a release has been merged back: until then a build from source reads the old number,
 * and the preview looked older than Stable (the owner, 2026-12-21: "we should see stable 3.21 and 3.22+... not 3.21+...").
 * So a build of the stable minor, or an older one, is named by the next minor, with its own commit. An npm release
 * that is not ahead of Stable is no preview: it shows no number.
 */
export function previewNumber(build: string | undefined, stable: string | undefined): string | undefined {
  const [, major, minor] = semver.exec(stable ?? '') ?? [], [, ahead, step] = semver.exec(build ?? '') ?? [];
  if (!build || !ahead || !major) return build;
  const commit = build.split('+')[1];
  if (!commit) return Bun.semver.order(build, stable!) > 0 ? build : undefined;
  return Bun.semver.order(`${ahead}.${step}.0`, `${major}.${minor}.0`) > 0 ? build : `${major}.${Number(minor) + 1}.0+${commit}`;
}
// The stable release: the material md3.io production is built with, not npm's latest (the owner, 2026-12-24,
// OD-20261224-02: Stable reads the version production runs; npm's latest can lead it until production deploys).
// Production knows it from its own install and writes it into its pages; the preview site reads it from there, as
// production reads the preview's build from the preview's pages. npm's latest stands in until it is known.
const release = /^\d+\.\d+\.\d+$/;
let productionBuild: string | undefined;
/** The release this site is built with, when it is the production site: the one its pages name. */
export const ownRelease = (): string | undefined => !process.env.MD3_PREVIEW && installed && release.test(installed) ? installed : undefined;
/** The material release named by a production page's marker, `<meta name="md3-release" content="material <version>">` (base.eta). */
export function releaseBuildOf(html: string): string | undefined {
  const version = /<meta name="md3-release" content="material ([^"]+)"/.exec(html)?.[1];
  return version && release.test(version) ? version : undefined;
}
/** The production release as the preview site has read it. */
export function setProductionBuild(version: string | undefined): void {
  productionBuild = version && release.test(version) ? version : undefined;
}
/** The minor after a release: the one material's next branch prepares. */
export function minorAfter(stable: string | undefined): string | undefined {
  const [, major, minor] = semver.exec(stable ?? '') ?? [];
  return major && `${major}.${Number(minor) + 1}.0`;
}
/**
 * The preview of a server that reads neither site, from npm's next tag: the tag stays behind the branch, so one that
 * is still of Stable's minor names the minor after it. Without a tag there is no number.
 */
export function previewFromTag(tag: string | undefined, stable: string | undefined): string | undefined {
  const [, major, minor] = semver.exec(tag ?? '') ?? [], after = minorAfter(stable);
  return major && after && Bun.semver.order(`${major}.${minor}.0`, after) < 0 ? after : tag;
}
/** The version a release shows: Stable the release production is built with, Preview the build next.md3.io runs (npm's tags until each is known). */
export const releaseVersion = (id: string): string | undefined => id === 'next'
  ? previewBuild || OTHER_ORIGIN ? previewNumber(previewBuild ?? versions.next, releaseVersion('latest')) : previewFromTag(versions.next, releaseVersion('latest'))
  : id === 'latest' ? ownRelease() ?? productionBuild ?? versions.latest : versions[id];

/** The number a release switch writes out. The preview is its minor alone (the owner, 2026-12-21: "we just want 3.22 as simple as this"); the release toolbar's label names the full build. */
export const switchVersion = (id: string, version: string | undefined): string | undefined => id === 'next' ? /^\d+\.\d+/.exec(version ?? '')?.[0] : version;

/** Reads the build next.md3.io runs. Not on the preview site itself, which knows it. */
export async function refreshPreviewBuild(onChange?: () => void): Promise<void> {
  if (process.env.MD3_PREVIEW || !OTHER_ORIGIN) return;
  try {
    // A query of its own each time: the page, not a copy an edge cache kept, should the address named have one.
    const response = await fetch(`${OTHER_ORIGIN}/?build=${Date.now()}`, { signal: AbortSignal.timeout(8000), headers: { accept: 'text/html' } });
    if (!response.ok) return;
    const version = previewBuildOf(await response.text());
    if (!version || version === previewBuild) return;
    previewBuild = version;
    onChange?.();
  } catch {
    // Unreachable: keep the build already known.
  }
}

/** Reads the release md3.io production is built with. Only on the preview site: production knows its own. */
export async function refreshProductionBuild(onChange?: () => void): Promise<void> {
  if (!process.env.MD3_PREVIEW || !OTHER_ORIGIN) return;
  try {
    const response = await fetch(`${OTHER_ORIGIN}/?release=${Date.now()}`, { signal: AbortSignal.timeout(8000), headers: { accept: 'text/html' } });
    if (!response.ok) return;
    const version = releaseBuildOf(await response.text());
    if (!version || version === productionBuild) return;
    productionBuild = version;
    onChange?.();
  } catch {
    // Unreachable: keep the release already known.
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
      changed ||= version !== versions[id];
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

/** Refresh npm's tags every ten minutes after the startup read, and each site's build every two minutes
 *  (next.md3.io's updater runs every two). */
export function watchReleases(onChange: () => void): void {
  setInterval(() => refreshReleases(onChange), 600_000).unref();
  setInterval(() => refreshPreviewBuild(onChange), 120_000).unref();
  setInterval(() => refreshProductionBuild(onChange), 120_000).unref();
}
