import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

export type PreviewMetadata = { version: string; sha: string; gitHead?: string; published?: string };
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
  const pkg = JSON.parse(readFileSync(resolve(root, 'node_modules/material/package.json'), 'utf8')) as { version: string; gitHead?: string };
  const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const metadata: PreviewMetadata = { version: pkg.version, sha, .../^[a-f0-9]{40}$/i.test(pkg.gitHead ?? '') ? { gitHead: pkg.gitHead } : {} };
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
  `<meta name="md3-preview" content="material ${escape(metadata.version)}; next ${escape(metadata.sha)}">`;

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
