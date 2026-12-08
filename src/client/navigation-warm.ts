// In-router hover/focus/touchstart warming cache for client-navigation.ts.
// Keeps up to 4 in-flight or settled HTML fetch promises for 30 s, drops
// aborted/failed entries immediately, and skips warming on Save-Data / 2g.

export interface WarmEntry {
  url: string;
  html: string;
}

export interface NetworkInfo {
  saveData?: boolean;
  effectiveType?: string;
}

export interface WarmCacheOptions {
  maxEntries?: number;
  ttlMs?: number;
  now?: () => number;
  fetchHtml: (url: string, signal: AbortSignal) => Promise<WarmEntry>;
  onReady?: (entry: WarmEntry) => void;
}

interface CacheRecord {
  promise: Promise<WarmEntry>;
  expiresAt: number;
  controller: AbortController;
}

/** Skip speculative warming when the user opted into Save-Data or is on a 2g connection. */
export function shouldWarm(connection?: NetworkInfo | null): boolean {
  if (!connection) return true;
  if (connection.saveData) return false;
  if (connection.effectiveType === '2g' || connection.effectiveType === 'slow-2g') return false;
  return true;
}

/** Cache key for an HTML document URL (ignores fragment). */
export const warmKey = (url: URL): string => `${url.origin}${url.pathname}${url.search}`;

export function createWarmCache(options: WarmCacheOptions) {
  const maxEntries = options.maxEntries ?? 4;
  const ttlMs = options.ttlMs ?? 30_000;
  const now = options.now ?? (() => Date.now());
  const entries = new Map<string, CacheRecord>();

  const prune = () => {
    const t = now();
    for (const [key, record] of entries) {
      if (record.expiresAt <= t) {
        entries.delete(key);
        record.controller.abort();
      }
    }
  };

  const warm = (url: URL): Promise<WarmEntry> => {
    prune();
    const key = warmKey(url);
    const existing = entries.get(key);
    if (existing) return existing.promise;

    while (entries.size >= maxEntries) {
      const oldest = entries.entries().next().value as [string, CacheRecord] | undefined;
      if (!oldest) break;
      entries.delete(oldest[0]);
      oldest[1].controller.abort();
    }

    const controller = new AbortController();
    const record: CacheRecord = {
      promise: null as unknown as Promise<WarmEntry>,
      expiresAt: now() + ttlMs,
      controller,
    };

    const promise = options.fetchHtml(key, controller.signal).then(
      entry => {
        if (entries.get(key) === record && !controller.signal.aborted) {
          options.onReady?.(entry);
        }
        return entry;
      },
      error => {
        if (entries.get(key) === record) entries.delete(key);
        throw error;
      },
    );
    // Avoid unhandled rejections when a background warm-up is aborted or fails before take().
    void promise.catch(() => {});
    record.promise = promise;
    entries.set(key, record);
    return promise;
  };

  const take = (url: URL): Promise<WarmEntry> | null => {
    prune();
    const key = warmKey(url);
    const record = entries.get(key);
    if (!record) return null;
    entries.delete(key);
    if (record.controller.signal.aborted) return null;
    return record.promise;
  };

  const abort = (url: URL): void => {
    const key = warmKey(url);
    const record = entries.get(key);
    if (!record) return;
    entries.delete(key);
    record.controller.abort();
  };

  const size = (): number => {
    prune();
    return entries.size;
  };

  const clear = (): void => {
    for (const record of entries.values()) record.controller.abort();
    entries.clear();
  };

  return { warm, take, abort, size, clear };
}
