// In-memory HTML response cache for production (and preview) processes.
// Empty at process start, so each deploy starts fresh; bypassed on the dev server (MD3_LIVE_RELOAD_PORT).

export const HTML_CACHE_MAX_BYTES = 64 * 1024 * 1024;
const ALLOWED_QUERY_PARAMS = new Set(['theme', 'framework']);

export interface HtmlCacheEntry {
  status: number;
  headers: [string, string][];
  body: Uint8Array<ArrayBuffer>;
}

/** Return the cache key (pathname + search) if this request is eligible for HTML caching, else null. */
export function htmlCacheKey(request: Request): string | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/')) return null;
  for (const name of url.searchParams.keys()) {
    if (!ALLOWED_QUERY_PARAMS.has(name)) return null;
  }
  return `${url.pathname}${url.search}`;
}

/** True when a response is a cacheable 200/404 HTML document without no-cache/no-store. */
export function isCacheableHtmlResponse(response: Response): boolean {
  if (response.status !== 200 && response.status !== 404) return false;
  const contentType = response.headers.get('Content-Type') ?? '';
  if (!/^text\/html(?:\s*;|$)/i.test(contentType)) return false;
  const cacheControl = response.headers.get('Cache-Control') ?? '';
  if (/\b(?:no-cache|no-store)\b/i.test(cacheControl)) return false;
  return true;
}

export class HtmlCache {
  private readonly store = new Map<string, HtmlCacheEntry>();
  private totalBytes = 0;

  constructor(private readonly maxBytes = HTML_CACHE_MAX_BYTES) {}

  get size(): number {
    return this.store.size;
  }

  get bytes(): number {
    return this.totalBytes;
  }

  get(key: string): HtmlCacheEntry | undefined {
    return this.store.get(key);
  }

  set(key: string, entry: HtmlCacheEntry): void {
    const size = entry.body.byteLength;
    if (size > this.maxBytes) return;
    const existing = this.store.get(key);
    if (existing) {
      this.totalBytes -= existing.body.byteLength;
      this.store.delete(key);
    }
    while (this.totalBytes + size > this.maxBytes && this.store.size > 0) {
      const oldestKey = this.store.keys().next().value!;
      const oldest = this.store.get(oldestKey)!;
      this.totalBytes -= oldest.body.byteLength;
      this.store.delete(oldestKey);
    }
    this.store.set(key, entry);
    this.totalBytes += size;
  }

  response(entry: HtmlCacheEntry, head: boolean): Response {
    return new Response(head ? null : entry.body, {
      status: entry.status,
      headers: new Headers(entry.headers),
    });
  }

  clear(): void {
    this.store.clear();
    this.totalBytes = 0;
  }
}
