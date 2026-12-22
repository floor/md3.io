// Every URL md3.io has published must keep answering: data/published-urls.txt holds the
// sitemap's URLs at origin/main 2b9e4622 (2026-10-02, before the segmented button page was
// deleted), the URLs retired before that whose 301s server.ts still serves
// (/docs/components/components/, and each guide's old /docs/components/<guide>/), plus every
// URL published since, sorted. Each answers 200, or 301 when the page moved or retired.
//
// The list is append-only: add a URL when a page is published; never remove one. Retiring a
// page means adding a 301 in server.ts first (/docs/components/segmented-button/ did), so
// its URL stays here answering 301 and the redirect cannot be dropped unnoticed. The second
// test closes the other half: every path sitemapPages() serves must be listed, so a new page
// fails the test until its URL is appended.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { handleRequest } from '../server';
import { isHiddenPath } from '../src/shared/visibility';
import { sitemapPages } from '../src/server/seo';

const urls = readFileSync(resolve(import.meta.dir, '../data/published-urls.txt'), 'utf8')
  .split('\n').map(line => line.trim()).filter(Boolean);

describe('published URLs', () => {
  test('every URL answers 200, or 301 for a retired page', async () => {
    const failures: string[] = [];
    for (const path of urls) {
      const status = (await handleRequest(new Request(`http://localhost${path}`))).status;
      if (status !== 200 && status !== 301) failures.push(`${path}: ${status}`);
    }
    expect(failures).toEqual([]);
    // Every published address rendered in turn (about 140 since the component tabs).
  }, 30_000);

  test('an old Docs address moves once, to a page', async () => {
    const at = async (path: string) => handleRequest(new Request(`http://localhost${path}`));
    const bare = urls.filter(path => path.startsWith('/docs/'));
    for (const path of [...bare, ...bare.map(path => path.slice(0, -1)), '/docs/theming.md', '/docs/frameworks/react.md', '/docs/frameworks.md']) {
      const moved = await at(path);
      expect(moved.status, path).toBe(301);
      const to = moved.headers.get('Location')!;
      expect(to, path).not.toContain('/docs');
      expect((await at(to)).status, `${path} -> ${to}`).toBe(200);
    }
    for (const [from, to] of [
      ['/docs/', '/core/'], ['/docs/theming/?x=1', '/core/theming/?x=1'], ['/docs/stylesheets/', '/get-started/stylesheets/'],
      ['/docs/getting-started/', '/get-started/installation/'], ['/docs/why-material/', '/why/'],
      ['/docs/components/getting-started/', '/get-started/installation/'], ['/docs/frameworks/?framework=html&x=1', '/core/architecture/web-components/?x=1'],
      ['/docs/components/drawer/', '/components/navigation-drawer/develop/'], ['/docs/theming.md', '/core/theming.md'],
    ]) expect((await at(from!)).headers.get('Location'), from).toBe(to!);
    // Develop left the rail for Core and Get started, and Theming, once in Styles, is in Core (2026-12-22):
    // each old address moves once, query kept, a Markdown twin to its twin.
    for (const [from, to] of [
      ['/styles/theming/', '/core/theming/'], ['/styles/theming/?x=1', '/core/theming/?x=1'], ['/styles/theming.md', '/core/theming.md'],
      ['/develop/', '/core/'], ['/develop/theming/', '/core/theming/'], ['/develop/architecture/', '/core/architecture/'],
      ['/develop/factory/', '/core/architecture/factory/'], ['/develop/web-components/?x=1', '/core/architecture/web-components/?x=1'],
      ['/develop/server-rendering.md', '/core/architecture/server-rendering.md'], ['/develop/scaffold/', '/core/layout/scaffold/'],
      ['/develop/frameworks/', '/get-started/frameworks/'], ['/develop/frameworks/react/', '/get-started/frameworks/react/'],
      ['/develop/frameworks/?framework=vue', '/get-started/frameworks/vue/'], ['/develop/stylesheets/', '/get-started/stylesheets/'],
      ['/develop/bundle-size.md', '/get-started/bundle-size.md'], ['/develop/upgrading/', '/get-started/upgrading/'],
      ['/components/scaffold/', '/core/layout/scaffold/'], ['/components/scaffold/develop.md', '/core/layout/scaffold.md'],
    ]) {
      const moved = await at(from!);
      expect(moved.status, from).toBe(301);
      expect(moved.headers.get('Location'), from).toBe(to!);
      expect((await at(to!)).status, to).toBe(200);
    }
    for (const path of ['/docs/missing/', '/docs/constructor/', '/docs/components/constructor/', '/docs/frameworks/missing/']) expect((await at(path)).status, path).toBe(404);
  }, 30_000);

  test('a link to a section of a moved or public page stays a link', async () => {
    // The old Theming address must answer its 301 while Styles' other pages stay hidden.
    expect(isHiddenPath('/styles/theming/#dark-mode')).toBe(false);
    expect(isHiddenPath('/styles/theming/?x=1#dark-mode')).toBe(false);
    expect(isHiddenPath('/core/theming/#dark-mode')).toBe(false);
    expect(isHiddenPath('/styles/color/#primary')).toBe(true);
    expect(await (await handleRequest(new Request('http://localhost/get-started/tailwind/'))).text()).toContain('href="/core/theming/#dark-mode"');
  });

  test('every sitemap path is in the list', () => {
    const listed = new Set(urls);
    const missing = sitemapPages().map(page => page.path).filter(path => !listed.has(path));
    expect(missing).toEqual([]);
  });
});
