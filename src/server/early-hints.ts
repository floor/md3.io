// The Link header Cloudflare turns into a 103 Early Hint. It carries the fonts the
// page preloads and the page's own stylesheet, and nothing else: the element
// stylesheets linked inside shadow roots are already preloaded from the head, and
// a hint for each of them would crowd out the files the first paint actually waits on.

const PRELOAD = /<link\b[^>]*\brel="preload"[^>]*>/gi;

/** The document's font and page-stylesheet preloads, as one Link header value. */
export function preloadLinkHeader(html: string): string | null {
  const parts: string[] = [];
  for (const tag of html.match(PRELOAD) ?? []) {
    const href = /href="([^"]+)"/.exec(tag)?.[1];
    const as = /as="([^"]+)"/.exec(tag)?.[1];
    if (!href || (as !== 'font' && as !== 'style')) continue;
    // Only the built page sheet. Element CSS and theme sheets stay in the head.
    if (as === 'style' && !href.includes('/dist/css/')) continue;
    const type = /type="([^"]+)"/.exec(tag)?.[1];
    let value = `<${href}>; rel=preload; as=${as}`;
    if (type) value += `; type=${type}`;
    if (/\bcrossorigin\b/.test(tag)) value += '; crossorigin';
    parts.push(value);
  }
  return parts.length ? parts.join(', ') : null;
}
