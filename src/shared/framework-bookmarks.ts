// The framework guides are Core's Frameworks, after Architecture (the owner, 2026-12-23).
export const frameworksPath = '/core/frameworks/';

export interface FrameworkBookmarkGuide {
  id: string;
  path: string;
  headings: string[];
}

/** Resolve a fragment from the old combined Frameworks page. This also runs inline before paint. */
export function frameworkBookmarkHref(url: URL, guides: readonly FrameworkBookmarkGuide[], saved: string | null): string | null {
  let hash: string;
  try { hash = decodeURIComponent(url.hash.slice(1)); } catch { return null; }
  if (!hash || hash === 'frameworks') return null;
  for (const { id, path, headings } of guides) {
    const prefix = id + '-';
    const heading = hash.slice(prefix.length);
    if (hash.startsWith(prefix) && headings.includes(heading)) return path + url.search + '#' + encodeURIComponent(heading);
  }
  const guide = guides.find(item => item.id === (saved || 'vanilla'));
  return guide?.headings.includes(hash) ? guide.path + url.search + '#' + encodeURIComponent(hash) : null;
}
