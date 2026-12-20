import { describe, expect, test } from 'bun:test';
import { createWarmCache, shouldWarm, warmKey, type WarmEntry } from '../src/client/site/navigation-warm';

describe('navigation warm-up cache', () => {
  test('reuses an existing warm promise across repeated warms and consumes it on take()', async () => {
    let fetches = 0;
    const ready: string[] = [];
    const cache = createWarmCache({
      fetchHtml: async url => {
        fetches++;
        return { url, html: `<html><title>${url}</title></html>` };
      },
      onReady: entry => ready.push(entry.url),
    });

    const a = new URL('https://md3.io/components/button/');
    const aWithHash = new URL('https://md3.io/components/button/#usage');
    expect(warmKey(a)).toBe(warmKey(aWithHash));

    const p1 = cache.warm(a);
    const p2 = cache.warm(aWithHash);
    expect(p1).toBe(p2);
    expect(fetches).toBe(1);

    const taken = cache.take(a);
    expect(taken).toBe(p1);
    const entry = await taken;
    expect(entry?.url).toBe('https://md3.io/components/button/');
    // Consumed on take(): a second take() returns null.
    expect(cache.take(a)).toBeNull();
    expect(cache.size()).toBe(0);
    // Consumed before or after settlement still leaves only 1 fetch.
    expect(fetches).toBe(1);
    // If settled before take(), onReady runs.
    const b = new URL('https://md3.io/components/card/');
    await cache.warm(b);
    expect(ready).toContain('https://md3.io/components/card/');
  });

  test('expires entries after 30 s TTL', async () => {
    let clock = 1_000;
    const signals: AbortSignal[] = [];
    const cache = createWarmCache({
      ttlMs: 30_000,
      now: () => clock,
      fetchHtml: async (url, signal) => {
        signals.push(signal);
        return { url, html: '<html></html>' };
      },
    });

    const url = new URL('https://md3.io/styles/');
    await cache.warm(url);
    expect(cache.size()).toBe(1);

    clock += 29_999;
    expect(cache.size()).toBe(1);

    clock += 1;
    expect(cache.take(url)).toBeNull();
    expect(cache.size()).toBe(0);
    expect(signals[0]!.aborted).toBe(true);
  });

  test('evicts and aborts the oldest entry when exceeding maxEntries (4)', async () => {
    const signals = new Map<string, AbortSignal>();
    const cache = createWarmCache({
      maxEntries: 4,
      fetchHtml: async (url, signal) => {
        signals.set(url, signal);
        return { url, html: '<html></html>' };
      },
    });

    for (const slug of ['a', 'b', 'c', 'd', 'e']) {
      await cache.warm(new URL(`https://md3.io/${slug}/`));
    }
    expect(cache.size()).toBe(4);
    expect(signals.get('https://md3.io/a/')?.aborted).toBe(true);
    expect(cache.take(new URL('https://md3.io/a/'))).toBeNull();
    expect(cache.take(new URL('https://md3.io/e/'))).not.toBeNull();
  });

  test('drops aborted and rejected entries immediately', async () => {
    let attempt = 0;
    const ready: string[] = [];
    let rejectFirst!: (err: unknown) => void;
    const cache = createWarmCache({
      fetchHtml: (url, signal) => {
        attempt++;
        if (attempt === 1) {
          return new Promise<WarmEntry>((_, reject) => {
            rejectFirst = reject;
            signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
          });
        }
        if (attempt === 2) return Promise.reject(new Error('HTTP 503'));
        return Promise.resolve({ url, html: '<html>ok</html>' });
      },
      onReady: entry => ready.push(entry.url),
    });

    const url = new URL('https://md3.io/develop/');
    cache.warm(url);
    cache.abort(url);
    expect(cache.size()).toBe(0);
    expect(cache.take(url)).toBeNull();
    expect(ready).toEqual([]);

    // Rejected fetch is dropped automatically so a subsequent warm retries cleanly.
    const failed = cache.warm(url);
    await expect(failed).rejects.toThrow('HTTP 503');
    expect(cache.size()).toBe(0);
    expect(cache.take(url)).toBeNull();

    // Third attempt succeeds.
    const ok = await cache.warm(url);
    expect(ok.html).toBe('<html>ok</html>');
    expect(ready).toEqual(['https://md3.io/develop/']);
    void rejectFirst;
  });

  test('skips warming on Save-Data or 2g connections', () => {
    expect(shouldWarm(undefined)).toBe(true);
    expect(shouldWarm(null)).toBe(true);
    expect(shouldWarm({ saveData: false, effectiveType: '4g' })).toBe(true);
    expect(shouldWarm({ saveData: false, effectiveType: '3g' })).toBe(true);
    expect(shouldWarm({ saveData: true, effectiveType: '4g' })).toBe(false);
    expect(shouldWarm({ saveData: false, effectiveType: '2g' })).toBe(false);
    expect(shouldWarm({ saveData: false, effectiveType: 'slow-2g' })).toBe(false);
  });
});
