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
      ['/docs/', '/core/'], ['/docs/theming/?x=1', '/styles/custom-properties/?x=1'], ['/docs/stylesheets/', '/styles/stylesheets/'],
      ['/docs/getting-started/', '/get-started/installation/'], ['/docs/why-material/', '/why/'],
      ['/docs/components/getting-started/', '/get-started/installation/'], ['/docs/frameworks/?framework=html&x=1', '/core/architecture/web-components/?x=1'],
      ['/docs/components/drawer/', '/components/navigation-drawer/develop/'], ['/docs/theming.md', '/styles/custom-properties.md'],
    ]) expect((await at(from!)).headers.get('Location'), from).toBe(to!);
    // Develop left the rail for Core and Get started (2026-12-22); Theming went back to Styles, the framework guides
    // from Get started to Core's Frameworks, and Specs to Core's Design tokens (2026-12-23): each old address moves
    // once, query kept, a Markdown twin to its twin.
    for (const [from, to] of [
      // Theming was renamed Custom properties (the owner, 2026-12-23): its addresses of both sections answer 301 to it.
      ['/styles/theming/', '/styles/custom-properties/'], ['/styles/theming/?x=1', '/styles/custom-properties/?x=1'], ['/styles/theming.md', '/styles/custom-properties.md'],
      ['/core/theming/', '/styles/custom-properties/'], ['/core/theming/?x=1', '/styles/custom-properties/?x=1'], ['/core/theming.md', '/styles/custom-properties.md'],
      ['/get-started/frameworks/', '/core/frameworks/'], ['/get-started/frameworks/react/', '/core/frameworks/react/'],
      ['/get-started/frameworks/?framework=vue', '/core/frameworks/vue/'], ['/get-started/frameworks/solid.md', '/core/frameworks/solid.md'],
      ['/get-started/frameworks.md', '/core/frameworks.md'],
      // Styling's two guides went to Styles' CSS group (the owner, 2026-12-23).
      ['/get-started/stylesheets/', '/styles/stylesheets/'], ['/get-started/stylesheets/?x=1', '/styles/stylesheets/?x=1'],
      ['/get-started/tailwind/', '/styles/tailwind/'], ['/get-started/tailwind.md', '/styles/tailwind.md'], ['/get-started/stylesheets.md', '/styles/stylesheets.md'],
      ['/develop/', '/core/'], ['/develop/theming/', '/styles/custom-properties/'], ['/develop/architecture/', '/core/architecture/'],
      ['/develop/factory/', '/core/architecture/factory/'], ['/develop/web-components/?x=1', '/core/architecture/web-components/?x=1'],
      ['/develop/server-rendering.md', '/core/architecture/server-rendering.md'], ['/develop/scaffold/', '/core/layout/scaffold/'],
      ['/develop/frameworks/', '/core/frameworks/'], ['/develop/frameworks/react/', '/core/frameworks/react/'],
      ['/develop/frameworks/?framework=vue', '/core/frameworks/vue/'], ['/develop/stylesheets/', '/styles/stylesheets/'],
      ['/develop/bundle-size.md', '/get-started/bundle-size.md'], ['/develop/upgrading/', '/get-started/upgrading/'],
      ['/components/scaffold/', '/core/layout/scaffold/'], ['/components/scaffold/develop.md', '/core/layout/scaffold.md'],
    ]) {
      const moved = await at(from!);
      expect(moved.status, from).toBe(301);
      expect(moved.headers.get('Location'), from).toBe(to!);
      expect((await at(to!)).status, to).toBe(200);
    }
    // Specs (dev-only) became Design tokens: its pages answer 301 wherever they are served.
    for (const [from, to] of [['/specs/', '/core/design-tokens/'], ['/specs/matrix/?x=1', '/core/design-tokens/reference/?x=1'], ['/conformance/matrix/', '/core/design-tokens/reference/'], ['/specs/coverage/', '/core/design-tokens/coverage/'], ['/conformance/', '/core/design-tokens/']]) {
      const moved = await at(from!);
      expect(moved.status, from).toBe(301);
      expect(moved.headers.get('Location'), from).toBe(to!);
    }
    for (const path of ['/docs/missing/', '/docs/constructor/', '/docs/components/constructor/', '/docs/frameworks/missing/']) expect((await at(path)).status, path).toBe(404);
  }, 30_000);

  test('a link to a section of a moved or public page stays a link', async () => {
    // Custom properties (once Theming) and the other CSS guides are published Styles pages, while Styles' review pages stay hidden.
    expect(isHiddenPath('/styles/custom-properties/#dark-mode')).toBe(false);
    expect(isHiddenPath('/styles/custom-properties/?x=1#dark-mode')).toBe(false);
    expect(isHiddenPath('/styles/stylesheets/')).toBe(false);
    expect(isHiddenPath('/styles/tailwind/#dark-mode')).toBe(false);
    expect(isHiddenPath('/styles/color/#primary')).toBe(true);
    expect(await (await handleRequest(new Request('http://localhost/styles/tailwind/'))).text()).toContain('href="/styles/custom-properties/#dark-mode"');
  });

  test('every sitemap path is in the list', () => {
    const listed = new Set(urls);
    const missing = sitemapPages().map(page => page.path).filter(path => !listed.has(path));
    expect(missing).toEqual([]);
  });
});
