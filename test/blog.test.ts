import { describe, expect, test } from 'bun:test';
import { blogFeed, blogGroups, blogHref, blogPosts, renderPost, type BlogPost } from '../src/server/blog';
import { isBlogPath, showsBlog } from '../src/shared/visibility';
import { siteAnswers } from './blog-harness';

const post = (source: string): BlogPost => ({ slug: 'test', title: 'Test', date: '2026-12-19', summary: 'S', kind: 'post', category: 'engineering', author: 'md3.io', source });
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

  test('shows on next.md3.io and the dev server, not on md3.io', () => {
    expect(showsBlog({})).toBe(false);
    expect(showsBlog({ MD3_PREVIEW: 'next' })).toBe(true);
    expect(showsBlog({ MD3_LIVE_RELOAD_PORT: '4311' })).toBe(true);
    expect(['/blog', '/blog/', '/blog/feed.xml'].every(isBlogPath)).toBe(true);
    expect(isBlogPath('/components/')).toBe(false);
  });

  test('on md3.io every blog address is a 404, and no page, map, index or metadata names it', () => {
    const blogPaths = ['/blog', '/blog/', '/blog/feed.xml', ...blogPosts.flatMap(item => [blogHref(item), blogHref(item).slice(0, -1)])];
    const pages = ['/', '/get-started/', '/develop/', '/styles/', '/components/', '/components/card/', '/credits/'];
    const files = ['/sitemap.xml', '/robots.txt', '/llms.txt', '/llms-full.txt', '/api/search?q=blog', '/api/search?q=release'];
    const site = siteAnswers('stable', [...blogPaths, ...pages, ...files]);
    for (const path of blogPaths) expect({ path, status: site[path]!.status }).toEqual({ path, status: 404 });
    for (const path of [...pages, ...files]) expect({ path, status: site[path]!.status }).toEqual({ path, status: 200 });
    // m3.material.io has a blog of its own, which the home page links to.
    for (const [path, { body }] of Object.entries(site)) {
      if (blogPaths.includes(path)) continue;
      expect({ path, named: body.match(/(?<!m3\.material\.io)\/blog\b[^"\s<]*/g) }).toEqual({ path, named: null });
    }
    for (const item of blogPosts) for (const path of files) expect(site[path]!.body).not.toContain(item.summary);
  }, 60_000);

  test('on next.md3.io the list, each post and the feed answer; each playground is drawn and each link to the site answers', () => {
    const links = [...new Set(blogPosts.flatMap(item => [...item.source.matchAll(/\]\((\/[^)#\s]*)/g)].map(match => match[1]!)))];
    const site = siteAnswers('next', ['/', '/blog/', '/blog/feed.xml', '/blog/no-such-post/', ...blogPosts.map(blogHref), ...links]);
    expect(site['/blog/']!.status).toBe(200);
    expect(site['/blog/feed.xml']!.type).toContain('application/rss+xml');
    expect(site['/blog/no-such-post/']!.status).toBe(404);
    expect(site['/']!.body).toContain('href="/blog/"');
    expect(site['/']!.body).toContain('href="/blog/feed.xml"');
    for (const item of blogPosts) {
      expect(site[blogHref(item)]!.status).toBe(200);
      const html = site[blogHref(item)]!.body;
      expect(html).not.toContain('<!-- playground');
      const wanted = [...item.source.matchAll(/<!-- playground: [a-z-]+ ([a-z,-]+) "/g)].flatMap(match => match[1]!.split(','));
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

  test('the feed is RSS 2.0 with one escaped item per post', () => {
    const feed = blogFeed();
    expect(feed).toStartWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"');
    expect(feed.match(/<item>/g)?.length).toBe(Math.min(20, blogPosts.length));
    expect(feed).not.toMatch(/<description>[^<]*&(?!amp;|lt;|gt;|quot;|apos;)/);
  });
});
