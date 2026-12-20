import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { blogFeed, blogGroups, blogHref, blogPosts, renderPost, type BlogPost } from '../src/server/blog';

const get = (path: string) => handleRequest(new Request(`http://localhost${path}`));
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

  test('serves the list, each post and the feed', async () => {
    expect((await get('/blog/')).status).toBe(200);
    for (const item of blogPosts) expect((await get(blogHref(item))).status).toBe(200);
    const feed = await get('/blog/feed.xml');
    expect(feed.headers.get('content-type')).toContain('application/rss+xml');
    expect((await get('/blog/no-such-post/')).status).toBe(404);
  });

  test('every playground a post names is drawn, and its links to the site answer', async () => {
    for (const item of blogPosts) {
      const html = await (await get(blogHref(item))).text();
      expect(html).not.toContain('<!-- playground');
      const wanted = [...item.source.matchAll(/<!-- playground: [a-z-]+ ([a-z,-]+) "/g)].flatMap(match => match[1]!.split(','));
      for (const key of wanted) expect(html).toContain(`aria-labelledby="property-${key}"`);
      for (const [, href] of item.source.matchAll(/\]\((\/[^)#\s]*)/g)) expect({ href, status: (await get(href!)).status }).toEqual({ href, status: 200 });
    }
  });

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
