import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';

function headingSkips(html: string): string[] {
  const cleaned = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const skips: string[] = [];
  let prev = 0;
  for (const m of cleaned.matchAll(/<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi)) {
    const attrs = m[2] ?? '';
    if (/role=["']presentation["']/.test(attrs)) continue;
    const level = Number(m[1]);
    if (prev > 0 && level > prev + 1) {
      const text = (m[3] ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      skips.push(`h${prev} -> h${level} (${text})`);
    }
    prev = level;
  }
  return skips;
}

describe('heading order across public pages', () => {
  test('no sitemap page skips a heading level', async () => {
    const sm = await (await handleRequest(new Request('http://localhost/sitemap.xml'))).text();
    const paths = [...sm.matchAll(/<loc>https?:\/\/[^<]+?(\/[^<]*)<\/loc>/g)].map(m => m[1]!);
    expect(paths.length).toBeGreaterThan(50);

    const failures: string[] = [];
    for (const path of paths) {
      const res = await handleRequest(new Request(`http://localhost${path}`));
      if (res.status !== 200) continue;
      const skips = headingSkips(await res.text());
      if (skips.length) failures.push(`${path}: ${skips.join(', ')}`);
    }
    expect(failures).toEqual([]);
  }, 30000);
});
