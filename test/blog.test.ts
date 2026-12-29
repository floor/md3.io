import { describe, expect, test } from 'bun:test';
import { resolve } from 'node:path';
import { blogFeed, blogGroups, blogHref, blogPosts, renderPost, type BlogPost } from '../src/server/blog';
import { docCard } from '../src/server/catalog';
import { isBlogPath, showsBlog } from '../src/shared/visibility';
import { siteAnswers } from './blog-harness';

const post = (source: string): BlogPost => ({ slug: 'test', title: 'Test', date: '2026-12-19', summary: 'S', kind: 'post', category: 'engineering', author: 'md3.io', file: 'docs/blog/2026-12-19-test.md', source });
const overview = '<section class="property-section" aria-labelledby="property-variant"><div class="property-section__heading"><h3>Variant</h3><div></div></div><div class="stage">V</div></section>'
  + '<section class="property-section" aria-labelledby="property-link"><div class="property-section__heading"><h3>Link</h3><div></div></div><div class="stage">L</div></section>';

describe('Blog', () => {
  test('reads every post in docs/blog, newest first, each with a title, a summary and a date', () => {
    expect(blogPosts.length).toBeGreaterThan(0);
    for (const item of blogPosts) {
      expect(item.title.length).toBeGreaterThan(0);
      expect(item.summary.length).toBeGreaterThan(0);
      expect(item.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(blogPosts.map(item => item.date)).toEqual([...blogPosts.map(item => item.date)].sort().reverse());
  });

  test('lists every post once, by category, each card with its date and category', () => {
    const groups = blogGroups();
    const items = groups.flatMap(group => group.items);
    expect(items.map(item => item.href).sort()).toEqual(blogPosts.map(blogHref).sort());
    for (const group of groups) expect(group.items.every(item => item.kicker.endsWith(` · ${group.label}`))).toBe(true);
    expect(groups.map(group => group.id)).toEqual([...new Set(groups.map(group => group.id))]);
  });

  // The owner, 2026-12-26: 3.23.0's card had no picture.
  test('every card shows a picture of its post', () => {
    const bare = blogGroups().flatMap(group => group.items).filter(item => !docCard(item).includes('slot="media"') || docCard(item).includes('data-art-place'));
    expect(bare.map(item => item.name)).toEqual([]);
  });

  test('shows on md3.io, next.md3.io and the dev server', () => {
    expect(showsBlog({})).toBe(true);
    expect(showsBlog({ MD3_PREVIEW: 'next' })).toBe(true);
    expect(showsBlog({ MD3_LIVE_RELOAD_PORT: '4311' })).toBe(true);
    expect(['/blog', '/blog/', '/blog/feed.xml'].every(isBlogPath)).toBe(true);
    expect(isBlogPath('/components/')).toBe(false);
  });

  test('md3.io lists the blog and every post in its sitemap, each with its canonical address', () => {
    const site = siteAnswers('stable', ['/sitemap.xml', '/blog', ...blogPosts.map(blogHref)]);
    expect(site['/blog']!.status).toBe(308);
    for (const path of ['/blog/', ...blogPosts.map(blogHref)]) expect(site['/sitemap.xml']!.body).toContain(`<loc>https://md3.io${path}</loc>`);
    for (const item of blogPosts) expect(site[blogHref(item)]!.body).toContain(`<link rel="canonical" href="${item.canonical ?? `https://md3.io${blogHref(item)}`}"`);
  }, 60_000);

  test.each(['stable', 'next'] as const)('on the %s site the list, each post and the feed answer; each playground is drawn and each link to the site answers', state => {
    const links = [...new Set(blogPosts.flatMap(item => [...item.source.matchAll(/\]\((\/[^)#\s]*)/g)].map(match => match[1]!)))];
    const site = siteAnswers(state, ['/', '/blog/', '/blog/feed.xml', '/blog/no-such-post/', ...blogPosts.map(blogHref), ...links]);
    expect(site['/blog/']!.status).toBe(200);
    expect(site['/blog/feed.xml']!.type).toContain('application/rss+xml');
    expect(site['/blog/no-such-post/']!.status).toBe(404);
    expect(site['/']!.body).toContain('href="/blog/"');
    expect(site['/']!.body).toContain('href="/blog/feed.xml"');
    for (const item of blogPosts) {
      expect(site[blogHref(item)]!.status).toBe(200);
      const html = site[blogHref(item)]!.body;
      expect(html).not.toContain('<!-- playground');
      // A part names sections, each with an optional list of its values (`connected:stacked+row`).
      const wanted = [...item.source.matchAll(/<!-- playground: [a-z-]+ ([a-z,:+-]+) "/g)].flatMap(match => match[1]!.split(',').map(part => part.split(':')[0]!));
      for (const key of wanted) expect(html).toContain(`aria-labelledby="property-${key}"`);
    }
    for (const href of links) expect({ href, status: site[href]!.status }).toEqual({ href, status: 200 });
  }, 60_000);

  test('a playground part sets its text beside the named sections, without their headings, under its caption', () => {
    const { html } = renderPost(post('# Test\n\n## Updates\n\n### Cards\n\n<!-- playground: card variant,link "Two cards" -->\n\nText.\n'), () => overview);
    expect(html).toContain('<div class="blog-feature"><div class="blog-feature__text">');
    expect(html).toContain('<div class="stage">V</div>');
    expect(html).toContain('<div class="stage">L</div>');
    expect(html).not.toContain('property-section__heading');
    expect(html).toContain('<figcaption>Two cards</figcaption>');
    expect(html).not.toContain('<h1');
  });

  test('a part that lists a section\'s values keeps those playgrounds only', () => {
    const block = (value: string) => `<div class="catalog-visual property-stage playground"><div id="property-connected-${value}-code">${value}</div></div>`;
    const connected = `<section class="property-section" aria-labelledby="property-connected"><div class="property-section__heading"><h3>Connected</h3><div></div></div>${block('stacked')}${block('row')}${block('error')}</section>`;
    const { html } = renderPost(post('# Test\n\n## Updates\n\n### Fields\n\n<!-- playground: text-field connected:stacked+row "Connected" -->\n\nText.\n'), () => connected);
    expect(html).toContain('id="property-connected-stacked-code"');
    expect(html).toContain('id="property-connected-row-code"');
    expect(html).not.toContain('id="property-connected-error-code"');
  });

  test('a post\'s header playground code answers on a cold server', async () => {
    const { postPlayground } = await import('../src/server/component-properties');
    const html = postPlayground('text-field', 'signup');
    const codeId = /\/api\/playground-code\/text-field\/(playground-post-[a-z-]+?)\.[a-f0-9]+\.json/.exec(html ?? '')?.[1];
    expect(codeId).toBeTruthy();
    // The 3.22 post's sign-up screen: an app on material's scaffold, on a device stage shown still.
    expect(html).toContain('device-stage--still');
    expect(html).toContain('<m-scaffold');
    // A fresh process has rendered no post: a cached post's code link must still answer.
    const cold = Bun.spawnSync(['bun', '-e', `const { playgroundCodePayload } = await import('./src/server/component-properties'); console.log(playgroundCodePayload('text-field', '${codeId}') ? 'found' : 'missing');`], { cwd: resolve(import.meta.dir, '..') });
    expect(cold.stdout.toString().trim().split('\n').at(-1)).toBe('found');
  }, 30_000);

  test('the feed is RSS 2.0 with one escaped item per post', () => {
    const feed = blogFeed();
    expect(feed).toStartWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"');
    expect(feed.match(/<item>/g)?.length).toBe(Math.min(20, blogPosts.length));
    expect(feed).not.toMatch(/<description>[^<]*&(?!amp;|lt;|gt;|quot;|apos;)/);
  });
});
