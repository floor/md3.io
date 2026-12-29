// What search engines and link previews read: the public pages with their lastmod
// (sitemap.xml), robots.txt, and each page's JSON-LD. The pages come from the data the
// routes serve, so a new component, document, style page or example is listed at once.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { root, componentName, designTokensPages, docSlugs, docHref, documentFile, frameworksPath, isGuide } from './content';
import { componentSlugs } from '../shared/components';
import { isHiddenComponent } from '../shared/visibility';
import { addonSlugs, addonsPublic, isAddonPath, isListedAddon, isUnlistedAddonPath, playgroundHref } from '../shared/addons';
import { blogPublic, playgroundPublic, specsPublic, stylesPublic } from '../shared/visibility';
import { blogHref, blogPosts } from './blog';
import { isOptionalAddonAvailable } from '../shared/addon-availability';
import { stylePages } from './styles';
import { mtrlVersion } from './tokens';

export const SITE = 'https://md3.io';
/**
 * Routes for the site's own use, never a page to index. robots.txt does not block them: a
 * blocked URL that pages link to (the playground's /preview/ frame) gets indexed unseen, as
 * "Indexed, though blocked by robots.txt". Crawled, they answer X-Robots-Tag: noindex.
 */
export const INTERNAL_PREFIXES = ['/api/', '/preview/'];

const today = new Date().toISOString().slice(0, 10);
/**
 * Every file's last commit date from one `git log` (newest first, so a file's first date is
 * its latest). Empty without git or history: every page then gets today.
 */
export async function gitDates(dir = root): Promise<Map<string, string>> {
  const dates = new Map<string, string>();
  try {
    const git = Bun.spawn(['git', 'log', '--format=%cd', '--date=short', '--name-only', 'HEAD'], { cwd: dir, stdin: 'ignore', stdout: 'pipe', stderr: 'ignore' });
    const log = await new Response(git.stdout).text();
    if (await git.exited !== 0) return dates;
    let date = '';
    for (const line of log.split('\n')) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(line)) date = line;
      else if (line && date && !dates.has(line)) dates.set(line, date);
    }
  } catch {}
  return dates;
}
// Read for the first sitemap request, without holding up any other. It was read at startup, where a busy disk
// kept the whole site from answering for two minutes (2026-12-21).
let dates = new Map<string, string>();
let datesRead: Promise<void> | undefined;
/** The latest date of some files; a path ending in / stands for everything under it. */
const lastmod = (...files: string[]): string => files.reduce((latest, file) => {
  const found = file.endsWith('/') ? [...dates].filter(([name]) => name.startsWith(file)).map(([, date]) => date) : [dates.get(file) ?? ''];
  return found.reduce((a, b) => b > a ? b : a, latest);
}, '') || today;

const shell = (name: string) => `src/server/shells/${name}.eta`;
/** A component's playground: its definition, and its own module where it has one (src/shared/button.ts). */
const componentFiles = (slug: string) => ['src/shared/components.ts', ...existsSync(resolve(root, `src/shared/${slug}.ts`)) ? [`src/shared/${slug}.ts`] : []];
const STYLE_SHELLS: Record<string, string> = { '/styles/': 'styles-overview', '/styles/themes/': 'styles-themes', '/styles/color/': 'styles-color', '/styles/typography/': 'document', '/styles/shape/': 'styles-shape' };

export interface SitemapPage { path: string; lastmod: string; priority: string }
/** Every public page, from the routes' own data, with its sources' last commit. */
export function sitemapPages(): SitemapPage[] {
  const pages: SitemapPage[] = [];
  const add = (path: string, priority: string, ...files: string[]) => pages.push({ path, priority, lastmod: lastmod(...files) });
  add('/', '1.0', shell('homepage'));
  add('/components/', '0.9', shell('catalog'), 'src/server/catalog.ts');
  for (const slug of componentSlugs.filter(slug => !isHiddenComponent(slug))) {
    add(`/components/${slug}/`, '0.8', ...componentFiles(slug), shell('component-tab'), 'src/server/component-overview.ts');
    if (playgroundPublic) add(`/components/${slug}/playground/`, '0.7', ...componentFiles(slug), shell('component'));
  }
  if (addonsPublic) {
    add('/addons/', '0.9', shell('catalog'), 'src/shared/addons.ts', 'src/server/catalog.ts');
    for (const slug of addonSlugs.filter(isListedAddon)) add(playgroundHref(slug), '0.8', `src/shared/content/${slug}.ts`, shell('component'));
  }
  add('/get-started/', '0.9', shell('get-started'), 'src/server/get-started.ts');
  add('/core/', '0.9', shell('docs'));
  add('/styles/', '0.8', shell('docs'));
  // Guides first, then the component references; docHref gives each its one URL.
  for (const slug of [...docSlugs].filter(slug => (addonsPublic || !isAddonPath(docHref(slug))) && !isUnlistedAddonPath(docHref(slug)) && (!isAddonPath(docHref(slug)) || isOptionalAddonAvailable(slug))).sort((a, b) => Number(isGuide(b)) - Number(isGuide(a)))) add(docHref(slug), isGuide(slug) ? '0.8' : '0.7', documentFile(slug));
  if (specsPublic) for (const { href } of designTokensPages) add(href, '0.7', 'data/specs/', 'src/server/specs.ts');
  if (stylesPublic) for (const { href } of stylePages) add(href, '0.7', shell(STYLE_SHELLS[href] ?? 'styles-overview'), 'src/server/tokens.ts');
  if (blogPublic) {
    add('/blog/', '0.7', 'docs/blog/');
    for (const post of blogPosts) add(blogHref(post), '0.6', post.file);
  }
  add('/privacy/', '0.3', shell('privacy'));
  add('/credits/', '0.3', shell('credits'));
  return pages;
}

const escapeXml = (text: string) => text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);
export async function sitemapXml(): Promise<string> {
  await (datesRead ??= gitDates().then(read => { dates = read; }));
  const urls = sitemapPages().map(page => `  <url><loc>${escapeXml(SITE + page.path)}</loc><lastmod>${page.lastmod}</lastmod><priority>${page.priority}</priority></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}
export const robotsTxt = (): string =>
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`;

/** A Core page inside a group (/core/<group>/<page>/): the group's overview, its own guide, as a breadcrumb. */
const coreGroupCrumb = (path: string) => {
  const group = /^\/core\/([a-z-]+)\/[a-z-]+\/$/.exec(path)?.[1];
  return group ? [{ name: componentName(group), path: `/core/${group}/` }] : [];
};
const SECTIONS: Record<string, string> = { 'Get started': '/get-started/', Components: '/components/', 'Add-ons': '/addons/', Core: '/core/', Styles: '/styles/' };
const author = { '@type': 'Organization', name: 'Floor IO', url: 'https://floor.io' };
/**
 * A page's structured data: on the home page mtrl itself and the site, with the search
 * that /?q= opens; elsewhere the trail Home → section → page. `name` is the page's own
 * name, its title without the site suffix.
 */
/** A guide's dates, from its front matter, for its TechArticle. */
export type ArticleDates = { created?: string; updated?: string };
export function structuredData(path: string, name: string, description: string, section: string, article?: ArticleDates): object[] {
  if (path === '/') return [
    {
      '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'material', applicationCategory: 'DeveloperApplication', operatingSystem: 'Web',
      url: SITE, description, author, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, softwareVersion: mtrlVersion,
      license: 'https://opensource.org/licenses/MIT', codeRepository: 'https://github.com/floor/material', programmingLanguage: { '@type': 'ComputerLanguage', name: 'TypeScript' },
    },
    {
      '@context': 'https://schema.org', '@type': 'WebSite', name: 'md3.io', url: SITE, publisher: author,
      potentialAction: { '@type': 'SearchAction', target: `${SITE}/?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
    },
  ];
  const sectionPath = SECTIONS[section];
  // A page outside the sections (Privacy) is one step from home: Home, then the page.
  const trail = sectionPath
    ? [{ name: 'Home', path: '/' }, { name: section, path: sectionPath },
      ...path !== frameworksPath && path.startsWith(frameworksPath) ? [{ name: 'Frameworks', path: frameworksPath }] : [],
      // A Core page in a group: the group's overview between (/core/architecture/factory/: Architecture).
      ...coreGroupCrumb(path),
      ...path === sectionPath ? [] : [{ name, path }]]
    : [{ name: 'Home', path: '/' }, { name, path }];
  const breadcrumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: trail.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: SITE + item.path })),
  };
  if (!article) return [breadcrumbs];
  // A guide is a TechArticle about Material Design 3 Expressive, and about its framework on a framework guide.
  const framework = path !== frameworksPath && path.startsWith(frameworksPath) ? name : null;
  const date = (value?: string) => value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
  return [breadcrumbs, {
    '@context': 'https://schema.org', '@type': 'TechArticle', headline: framework ? `${framework} components for Material Design 3 Expressive` : name,
    description, url: SITE + path, mainEntityOfPage: SITE + path, inLanguage: 'en',
    datePublished: date(article.created), dateModified: date(article.updated ?? article.created), author, publisher: author,
    about: [{ '@type': 'Thing', name: 'Material Design 3 Expressive' }, ...framework ? [{ '@type': 'Thing', name: framework }] : []],
    isPartOf: { '@type': 'WebSite', name: 'md3.io', url: SITE },
  }];
}
/** JSON for a <script> element: `<` escaped, so no text in it can close the element. */
export const jsonForScript = (value: unknown): string =>
  JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/**
 * The title a search result shows: the page's name with the words people search for
 * ("Material 3 Expressive" where a reader lands, "Material Design 3" on the reference
 * tabs, "web", "md3"), under 65 characters. Google names the evolution "Material 3
 * Expressive" / "M3 Expressive" (m3.material.io and its blog, read 2026-11-25). The name alone stays the
 * breadcrumb's (structuredData).
 */
export function documentTitle(path: string, name: string): string {
  // No site name in titles (the owner, 2026-12-06): search results show it already, from og:site_name and WebSite.
  if (path === '/') return 'The Material Component Library';
  if (path === '/components/') return 'All Material 3 Expressive components for the web';
  if (path === '/core/') return 'Material Design 3 for the web: core';
  const tab = /^\/components\/[a-z-]+\/(develop|accessibility)\/$/.exec(path)?.[1];
  const component = name.replace(/: (Develop|Accessibility)$/, '');
  if (tab === 'develop') return `${component} API and examples – Material Design 3`;
  if (tab === 'accessibility') return `${component} accessibility – Material Design 3`;
  if (/^\/components\/[a-z-]+\/$/.test(path)) return `${component} – Material 3 Expressive web component`;
  // A framework guide ties its framework to Material Design 3 Expressive (the owner, 2026-12-03); the other
  // guides, under /core/, /styles/ and /get-started/, name Material Design 3 for the web.
  if (path.startsWith(frameworksPath) && /^[a-z]+\/$/.test(path.slice(frameworksPath.length))) return `${name} components for Material Design 3 Expressive`;
  if (/^\/(?:core|styles|get-started)\/(?:[a-z0-9-]+\/)+$/.test(path)) return `${name} – Material Design 3 for the web`;
  return name;
}
