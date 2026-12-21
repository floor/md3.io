import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { sourcePreviewVersion } from './preview-version';

export type PreviewMaterialManifest = { version: string; gitHead?: string; md3PreviewCommit?: string };
export const validSourceCommit = (sha?: string): sha is string => typeof sha === 'string' && sha.length === 40 && /^[a-f0-9]{40}$/.test(sha);
export function installedPreviewMaterial(root: string): PreviewMaterialManifest {
  return JSON.parse(readFileSync(resolve(root, 'node_modules/material/package.json'), 'utf8')) as PreviewMaterialManifest;
}

function linkedMaterialCommit(root: string): string | undefined {
  const pkg = resolve(root, 'node_modules/material');
  if (!lstatSync(pkg).isSymbolicLink()) return;
  try {
    const linked = realpathSync(pkg);
    if (execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: linked, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() !== linked) return;
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: linked, encoding: 'utf8' }).trim();
    if (validSourceCommit(commit)) return commit;
  } catch { /* A link can point at an extracted npm package. */ }
}

function previewMaterialSource(root: string, pkg: PreviewMaterialManifest): string | undefined {
  return pkg.md3PreviewCommit ?? linkedMaterialCommit(root);
}

/**
 * The release whose measurements the site must hold: the installed npm package's. A build from source (the preview's, or
 * a linked checkout, as localhost:4300 runs) has no measurement of its own, so it gives undefined and the site shows the
 * table it has, labelled with that table's release. Without this, 4300 stops at each material release until md3.io pins it.
 */
export function measuredMaterial(root: string, mode = process.env.MD3_PREVIEW): string | undefined {
  const pkg = installedPreviewMaterial(root);
  return mode === 'next' || validSourceCommit(previewMaterialSource(root, pkg)) ? undefined : pkg.version;
}

export function installedPreviewAddons(root: string): string | undefined {
  try {
    const pkg = JSON.parse(readFileSync(resolve(root, 'node_modules/material-addons/package.json'), 'utf8')) as PreviewMaterialManifest;
    if (validSourceCommit(pkg.md3PreviewCommit)) return sourcePreviewVersion(pkg.version, pkg.md3PreviewCommit);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export type PreviewMetadata = { addons?: string; version: string; sha: string; gitHead?: string; published?: string };
/**
 * The version the preview names. A local build of material's next branch says a plain version (3.19.0): the -next.N
 * suffix is added only at publish. When npm's next tag is a prerelease of that version, the preview names the tag.
 */
export function previewVersion(installed: string, nextTag: unknown): string {
  return /^\d+\.\d+\.\d+$/.test(installed) && typeof nextTag === 'string' && nextTag.startsWith(`${installed}-`) && /^\d+\.\d+\.\d+-[\w.]+$/.test(nextTag) ? nextTag : installed;
}
const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
/** Called once at startup, only in the opt-in preview. Registry outages never invent a date. */
export async function loadPreviewMetadata(mode: string | undefined, fetcher: typeof fetch = fetch): Promise<PreviewMetadata | null> {
  if (mode !== 'next') return null;
  const root = resolve(import.meta.dir, '../..');
  const pkg = installedPreviewMaterial(root);
  const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const source = previewMaterialSource(root, pkg);
  const addons = installedPreviewAddons(root);
  if (source !== undefined) return { version: sourcePreviewVersion(pkg.version, source), sha, gitHead: source, addons };
  const metadata: PreviewMetadata = { version: pkg.version, sha, addons, .../^[a-f0-9]{40}$/i.test(pkg.gitHead ?? '') ? { gitHead: pkg.gitHead } : {} };
  try {
    const response = await fetcher('https://registry.npmjs.org/material', { signal: AbortSignal.timeout(5000), headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`npm HTTP ${response.status}`);
    const registry = await response.json() as { time?: Record<string, string>; 'dist-tags'?: Record<string, unknown> };
    metadata.version = previewVersion(pkg.version, registry['dist-tags']?.next);
    const published = registry.time?.[metadata.version];
    if (published && Number.isFinite(Date.parse(published))) metadata.published = new Date(published).toISOString();
  } catch { console.warn('Preview: npm publish date unavailable at startup.'); }
  return metadata;
}

/** Stable machine-readable identity, independent of the visible page design. */
export const previewMarker = (metadata: PreviewMetadata): string =>
  `<meta name="md3-preview" content="material ${escape(metadata.version)}${metadata.addons ? `; material-addons ${escape(metadata.addons)}` : ''}; next ${escape(metadata.sha)}">`;

/** An identity when unset: preserves the original response's status, headers and bytes. */
export async function previewResponse(response: Response, metadata: PreviewMetadata | null, head = false): Promise<Response> {
  if (!metadata) return response;
  const headers = new Headers(response.headers);
  headers.set('X-Robots-Tag', 'noindex');
  if (!head && headers.get('Content-Type')?.startsWith('text/html')) {
    let body = await response.text();
    body = body.replace('</head>', `${previewMarker(metadata)}</head>`);
    headers.delete('Content-Length');
    return new Response(body, { status: response.status, headers });
  }
  return new Response(head ? null : response.body, { status: response.status, headers });
}
