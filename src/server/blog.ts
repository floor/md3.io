// The Blog (the owner, 2026-12-19): dated posts in docs/blog/<YYYY-MM-DD>-<slug>.md, newest first, and
// an RSS 2.0 feed. A post is a `post` or a `release` (a material release's notes). No comments or tags yet.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderMarkdown, root } from './content';
import { SITE } from './seo';

export interface BlogPost { slug: string; title: string; date: string; summary: string; kind: 'post' | 'release'; category: BlogCategory; canonical?: string; hero?: string; art?: string; playground?: string; author: string; role?: string; model?: string; effort?: string; file: string; source: string }

/** The categories (the owner, 2026-12-19): a post's `category:`, in the list's order. A release's notes are Releases. */
export const BLOG_CATEGORIES = [['releases', 'Releases'], ['components', 'Components'], ['engineering', 'Engineering'], ['team', 'Team']] as const;
export type BlogCategory = (typeof BLOG_CATEGORIES)[number][0];
const categoryOf = (category: string | undefined, kind: string | undefined): BlogCategory =>
  BLOG_CATEGORIES.find(([id]) => id === category)?.[0] ?? (kind === 'release' ? 'releases' : 'engineering');

const blogDir = resolve(root, 'docs/blog');
const FILE = /^(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)\.md$/;

const frontMatter = (text: string) => {
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  const meta = Object.fromEntries((head?.[1] ?? '').split(/\r?\n/)
    .map(line => /^([a-z]+):\s*(.*)$/.exec(line.trim())).filter(Boolean)
    .map(match => [match![1]!, match![2]!.trim().replace(/^"(.*)"$/, '$1')]));
  return { meta, body: head ? text.slice(head[0].length) : text };
};

/** Every post, newest first; a file whose name is not <date>-<slug>.md is not a post. */
export const blogPosts: BlogPost[] = (existsSync(blogDir) ? readdirSync(blogDir) : [])
  .map(name => FILE.exec(name))
  .filter((match): match is RegExpExecArray => match !== null)
  .map(([name, fileDate, slug]) => {
    const { meta, body } = frontMatter(readFileSync(resolve(blogDir, name), 'utf8'));
    return {
      slug: slug!, title: meta.title ?? slug!, date: meta.date ?? fileDate!, summary: meta.summary ?? '',
      kind: meta.kind === 'release' ? 'release' as const : 'post' as const, category: categoryOf(meta.category, meta.kind), canonical: meta.canonical, hero: meta.hero, art: meta.art, playground: meta.playground, author: meta.author ?? 'md3.io', role: meta.role, model: meta.model, effort: meta.effort, file: `docs/blog/${name}`, source: body,
    };
  })
  // The latest first (the owner, 2026-12-22): by date, then two releases of one day by version (3.22.0 before 3.21.0).
  .sort((a, b) => b.date.localeCompare(a.date)
    || (a.kind === 'release' && b.kind === 'release' ? b.slug.localeCompare(a.slug, 'en', { numeric: true }) : a.slug.localeCompare(b.slug)));

export const blogHref = (post: Pick<BlogPost, 'slug'>) => `/blog/${post.slug}/`;
export const blogPostAt = (path: string) => blogPosts.find(post => blogHref(post) === path);
export const formatPostDate = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
/** The hero's short date, "Dec 18, 2026". */
export const formatShortDate = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const kindLabel = (post: BlogPost) => BLOG_CATEGORIES.find(([id]) => id === post.category)![1];

/** The list page's groups, one per year, as the Develop overview's cards. */
/** The list page's groups, one per category with posts, newest first in each: what "On this page" filters by. */
export const blogGroups = () => BLOG_CATEGORIES.filter(([id]) => blogPosts.some(post => post.category === id))
  .map(([id, label]) => ({ id: `category-${id}`, label, items: blogPosts.filter(post => post.category === id).map(post => ({ name: post.title, href: blogHref(post), summary: post.summary, kicker: `${formatPostDate(post.date)} · ${label}`, date: post.date, hero: post.hero, art: post.art })) }));

/** One section of a component's Overview (its live playground), without its heading: what a post shows beside its text. */
/** The section's own values only, when the line names some (`connected:stacked+row`): each value is one playground block. */
function onlyValues(chunk: string, key: string, values: string[]): string {
  const blocks = /<div class="catalog-visual[^"]*property-stage playground[^"]*">/g;
  let out = '', from = 0;
  for (let match = blocks.exec(chunk); match; match = blocks.exec(chunk)) {
    // The block's end: its <div>s balanced.
    let depth = 0, at = match.index;
    const tags = /<(\/?)div[\s>]/g;
    tags.lastIndex = at;
    for (let tag = tags.exec(chunk); tag; tag = tags.exec(chunk)) { depth += tag[1] ? -1 : 1; if (!depth) { at = tags.lastIndex; break; } }
    const end = chunk.indexOf('>', at - 1) + 1;
    const block = chunk.slice(match.index, end);
    const value = new RegExp(`id="property-${key}-([a-z-]+?)(?:-set)?-code"`).exec(block)?.[1];
    out += chunk.slice(from, match.index) + (value && !values.includes(value) ? '' : block);
    from = blocks.lastIndex = end;
  }
  return out + chunk.slice(from);
}

function overviewSection(overview: string, part: string): string {
  const [key, list] = part.split(':') as [string, string | undefined];
  const start = overview.indexOf(`<section class="property-section" aria-labelledby="property-${key}">`);
  if (start < 0) return '';
  const next = overview.indexOf('<section class="property-section" ', start + 1);
  const chunk = next < 0 ? overview.slice(start, overview.lastIndexOf('</section>') + '</section>'.length) : overview.slice(start, next);
  const section = chunk.replace(/<div class="property-section__heading">[\s\S]*?<\/div><\/div>/, '');
  return list ? onlyValues(section, key, list.split('+')) : section;
}

/**
 * A post's page: its body without the title line (the header carries it), and its sections. A `###` part holding
 * `<!-- playground: <component> <section>[,<section>] "<caption>" -->` is laid out as m3.material.io's posts lay out a component
 * update (the owner, 2026-12-19): its heading, text and link at the left, the component's live Overview playground
 * at the right with its caption under it.
 */
export function renderPost(post: BlogPost, overviewOf: (slug: string) => string | null = () => null) {
  const { html, toc } = renderMarkdown(post.source.replace(/^\s*#\s+.*\r?\n/, ''));
  const PLAYGROUND = /<!-- playground: ([a-z-]+) ([a-z,:+-]+) "([^"]*)" -->\n?/;
  const laidOut = html.replace(/(<h3[\s\S]*?)(?=<h[23][\s>]|$)/g, part => {
    const match = PLAYGROUND.exec(part);
    if (!match) return part;
    const [, slug, key, caption] = match;
    const overview = overviewOf(slug!);
    // One section, or several in a row (`card header-icon,link`), or some of a section's values (`text-field connected:stacked+row`).
    // An app's own title is no heading of the post (catalogCard, and src/client/catalog/app-bar.ts once it is upgraded).
    const stage = overview ? key!.split(',').map(part => overviewSection(overview, part)).join('').replaceAll('<h1 part="headline"', '<h1 part="headline" role="presentation"') : '';
    const text = part.replace(PLAYGROUND, '');
    return `<div class="blog-feature"><div class="blog-feature__text">${text}</div><figure class="blog-feature__figure">${stage}<figcaption>${escapeXml(caption!)}</figcaption></figure></div>\n`;
  });
  return { html: laidOut, toc, heading: `<h1>${escapeXml(post.title)}</h1>`, lead: `${formatPostDate(post.date)} · ${kindLabel(post)}` };
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

/** RSS 2.0: the latest 20 posts, RFC 822 dates (noon UTC on the post's day). */
export function blogFeed(): string {
  const items = blogPosts.slice(0, 20).map(post => [
    '    <item>',
    `      <title>${escapeXml(post.title)}</title>`,
    `      <link>${SITE}${blogHref(post)}</link>`,
    `      <guid isPermaLink="true">${SITE}${blogHref(post)}</guid>`,
    `      <pubDate>${new Date(`${post.date}T12:00:00Z`).toUTCString()}</pubDate>`,
    `      <category>${kindLabel(post)}</category>`,
    `      <description>${escapeXml(post.summary)}</description>`,
    '    </item>',
  ].join('\n'));
  const latest = blogPosts[0] ? `\n    <lastBuildDate>${new Date(`${blogPosts[0].date}T12:00:00Z`).toUTCString()}</lastBuildDate>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>md3.io blog</title>
    <link>${SITE}/blog/</link>
    <atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml" />
    <description>News and release notes of material, Material Design 3 for the web.</description>
    <language>en</language>${latest}
${items.join('\n')}
  </channel>
</rss>
`;
}
