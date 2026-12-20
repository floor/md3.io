import { RELEASES } from './releases';
import { renderElement } from 'material/ssr';
import { renderStyles } from './element-styles';
import { frameworkBookmarkHref, frameworksPath } from '../shared/framework-bookmarks';
export { frameworksPath };
import { readdirSync, readFileSync } from 'node:fs';
import { materialSizes, sizeTableMarkdown } from './material-sizes';
import { installedPreviewMaterial, validSourceCommit } from './next-preview';
import { withHeapBudgets } from './material-heap-budgets';
import { resolve } from 'node:path';
import { Marked, Renderer, type Tokens } from 'marked';
import hljs from 'highlight.js';
import { renderExample } from './example-block';
import { FRAMEWORKS } from '../shared/frameworks';
import { addons, addonsPublic, isAddon, retiredAddons } from '../shared/addons';
import { components } from '../shared/components';
import { isHiddenComponent, isHiddenPath, scaffoldPublic } from '../shared/visibility';
import { withAccessibility } from './accessibility';

export const root = resolve(import.meta.dir, '../..');
export const docsDir = resolve(root, 'docs/components');
export const addonDocsDir = resolve(root, 'docs/addons');
const groups: Record<string, string[]> = {
  'Actions': ['button', 'icon-button', 'button-group', 'split-button', 'segmented-button', 'fab', 'extended-fab', 'fab-menu'],
  'Selection & input': ['checkbox', 'switch', 'radios', 'chips', 'slider', 'text-field', 'select', 'search', 'datepicker', 'timepicker', 'scroll-fields'],
  'Navigation': ['navigation-rail', 'navigation-bar', 'navigation-drawer', 'tabs', 'menu', 'app-bar', 'toolbar', 'navigation'],
  'Containment': ['card', 'list', 'carousel', 'divider', 'dialog', 'bottom-sheet', 'side-sheet'],
  'Communication': ['badge', 'progress', 'loading-indicator', 'snackbar', 'tooltip'],
  // M3 puts the scaffold in Foundations, Layout (m3.material.io/foundations/layout/scaffold/overview, read 2026-12-06).
  'Layout': ['scaffold'],
};
/** The guide source, saved framework id, and public path segment. */
export const frameworkGuides = [
  { slug: 'vanilla', id: 'vanilla', route: 'factory' },
  { slug: 'web-components', id: 'html', route: 'web-components' },
  { slug: 'react', id: 'react', route: 'react' },
  { slug: 'vue', id: 'vue', route: 'vue' },
  { slug: 'svelte', id: 'svelte', route: 'svelte' },
  { slug: 'solid', id: 'solid', route: 'solid' },
] as const;
export type FrameworkGuide = typeof frameworkGuides[number];
/** Factories and web components are the library's own APIs: Develop pages, not frameworks (the owner, 2026-12-01). */
export const isOwnApi = (slug: string) => slug === 'vanilla' || slug === 'web-components';
export const frameworkGuideHref = (guide: FrameworkGuide) => `${isOwnApi(guide.slug) ? '/develop/' : frameworksPath}${guide.route}/`;
const frameworkGuide = (slug: string) => frameworkGuides.find(guide => guide.slug === slug);

const START = ['installation'];
/** The guides outside the sections, at their own addresses. */
const ALONE: Record<string, string> = { 'why-material': '/why/' };
const STYLES = ['theming'];

/** Reading order for every Develop drawer and the pager. */
const DEVELOP = [
  { name: 'Architecture', id: 'architecture', overview: 'architecture', slugs: ['vanilla', 'web-components', 'server-rendering', 'events-and-overlays', 'markup'] },
  { name: 'Frameworks', id: 'frameworks', overview: 'frameworks', slugs: ['react', 'vue', 'svelte', 'solid'] },
  { name: 'Styling', id: 'styling', slugs: ['stylesheets', 'tailwind'] },
  // Until its component page is published (src/shared/visibility.ts), the scaffold stays the Develop guide it was.
  ...(scaffoldPublic ? [] : [{ name: 'Layout', id: 'layout', slugs: ['scaffold'] }] as const),
  'bundle-size',
  'performance',
  'upgrading',
] as const;
const GUIDES = [...Object.keys(ALONE), ...START, ...STYLES, ...DEVELOP.flatMap(item => typeof item === 'string' ? [item] : 'overview' in item ? [item.overview, ...item.slugs] : item.slugs)];
const names: Record<string, string> = { tailwind: 'Tailwind CSS', frameworks: 'Frameworks', vanilla: 'Factory', 'why-material': 'Why material', 'web-components': 'Web Components', solid: 'Solid', 'server-rendering': 'Server rendering', 'upgrading': 'Upgrading to 3.17', markup: 'Markup and sanitizing', 'events-and-overlays': 'Events and overlays', 'bottom-app-bar': 'Bottom app bar' };
export const isGuide = (slug: string) => GUIDES.includes(slug);
const markdownSlugs = (dir: string) => readdirSync(dir)
  .filter(name => name.endsWith('.md') && !name.startsWith('_'))
  .map(name => name.slice(0, -3));
export const addonDocSlugs: string[] = markdownSlugs(addonDocsDir).filter(slug => isAddon(slug));
const addonDocuments = new Set(addonDocSlugs);
/** A document's canonical URL and the markdown that backs it. */
// A component's documentation is its Develop tab (and its Accessibility tab). A guide is under
// Get started, Styles or Develop. The addresses under /docs/ are the old ones (movedDoc).
export function docHref(slug: string): string {
  const guide = frameworkGuide(slug);
  if (guide) return frameworkGuideHref(guide);
  if (Object.hasOwn(ALONE, slug)) return ALONE[slug]!;
  if (isGuide(slug)) return `/${START.includes(slug) ? 'get-started' : STYLES.includes(slug) ? 'styles' : 'develop'}/${slug}/`;
  return addonDocuments.has(slug) ? `/addons/${slug}/develop/` : `/components/${slug}/develop/`;
}
/** The guide at an address. */
export const guideAt = (path: string): string | undefined => GUIDES.find(slug => docHref(slug) === path);
const renamedDocs = new Map([
  ['getting-started', 'installation'], ['components', 'architecture'], ['textfield', 'text-field'],
  ['top-app-bar', 'app-bar'], ['drawer', 'navigation-drawer'], ['bottom-app-bar', 'toolbar'],
]);
/** Guides that became components: the scaffold was a Develop guide until 2026-12-06 (/develop/scaffold/). */
export const formerGuides = new Set(scaffoldPublic ? ['scaffold'] : []);
/** Where an address under /docs/ moved to, in one step; null when it never was a page. */
export function movedDoc(path: string, framework: string | null = null): string | null {
  if (/^\/docs\/?$/.test(path)) return '/develop/';
  const match = /^\/docs\/(?:(components|addons|frameworks)\/)?([a-z0-9-]+)(\/|\.md)?$/.exec(path);
  if (!match) return null;
  const [, section, name, ending] = match;
  if (section === 'addons' && retiredAddons.has(name!)) return '/addons/';
  const guide = section === 'frameworks' ? frameworkGuides.find(item => item.route === name)
    : name === 'frameworks' && !section && ending !== '.md' ? frameworkGuides.find(item => item.id === framework) : undefined;
  const slug = guide?.slug ?? (section === 'frameworks' ? '' : renamedDocs.get(name!) ?? name!);
  const known = section === 'addons' ? isAddon(slug) : isGuide(slug) || formerGuides.has(slug) || section === 'components' && (slug === 'form' || slug === 'colorpicker' || Object.hasOwn(components, slug));
  if (!known) return null;
  return ending === '.md' && !addonDocuments.has(slug) ? `${docHref(slug).slice(0, -1)}.md` : docHref(slug);
}
/** Where a link into a document's section goes: a component's Accessibility section is its own tab. */
export const docAnchorHref = (slug: string, anchor = '') => !isGuide(slug) && anchor === 'accessibility'
  ? `/${addonDocuments.has(slug) ? 'addons' : 'components'}/${slug}/accessibility/`
  : `${docHref(slug)}${anchor ? `#${anchor}` : ''}`;
export const documentFile = (slug: string) => `docs/${addonDocuments.has(slug) ? 'addons' : 'components'}/${slug}.md`;
/** A component's name is the registry's (one source). A guide's is `names`, or its slug in title case. */
export const componentName = (slug: string) => isAddon(slug) ? addons[slug].name : slug in components ? components[slug as keyof typeof components].name : names[slug] ?? slug.charAt(0).toUpperCase() + slug.slice(1).replaceAll('-', ' ');
const slugs = new Set([...markdownSlugs(docsDir), ...addonDocSlugs]);
export const docSlugs = [...slugs];
/** The package managers of an `install` block, in switch order, with their add commands. */
export const PACKAGE_MANAGERS = [
  { id: 'bun', command: 'bun add' },
  { id: 'npm', command: 'npm install' },
  { id: 'pnpm', command: 'pnpm add' },
  { id: 'yarn', command: 'yarn add' },
] as const;

/**
 * The package a reader installs for this version of the library. A prerelease (a hyphen
 * in the version) is published on the `next` dist-tag; a release is `material`.
 */
export function installSpecifier(version: string): string {
  return version.includes('-') ? 'material@next' : 'material';
}

/** The library this site is built against (`node_modules/material`). */
const libraryVersion = (): string => installedPreviewMaterial(root).version;

/** The release an install block shows until the reader chooses: npm's latest (the owner, 2026-12-02). */
export const defaultRelease = (): typeof RELEASES[number]['id'] => 'latest';

/**
 * An `install` fence (its text is the packages) as one command per package manager, with a
 * switch between them. The reader's choice is on :root[data-package-manager] before paint
 * (base.eta), and site.ts remembers it; npm without it. `material` follows the reader's
 * release the same way (:root[data-release], the home page's chips).
 */
export function renderInstall(packages: string, release: typeof RELEASES[number]['id'] = defaultRelease()): string {
  const names = packages.split(/\s+/).filter(Boolean);
  // Material's connected button group, its buttons one width (the owner, 2026-12-03). One group per
  // package manager, each with its own selected: the CSS shows the reader's before paint, as it shows
  // their command, since a group's selection is drawn inside its shadow root.
  const items = PACKAGE_MANAGERS.map(({ id }) => `<m-button-group-item value="${id}">${id}</m-button-group-item>`).join('');
  const options = PACKAGE_MANAGERS.map(({ id }) => renderElement('m-button-group', { kind: 'connected', selection: 'single', required: true, size: 'xs', variant: 'tonal', value: id, 'aria-label': 'Package manager', class: 'doc-install__switch', 'data-package-manager': id }, items, renderStyles)).join('');
  const commands = (text: string) => PACKAGE_MANAGERS.map(({ id, command }) =>
    `<pre class="doc-install__command" data-package-manager="${id}" tabindex="0" role="group" aria-label="Bash code"><code class="hljs language-bash">${hljs.highlight(`${command} ${text}`, { language: 'bash' }).value}</code></pre>`).join('');
  const body = names.includes('material')
    ? RELEASES.map(({ id, specifier }) => `<div class="doc-install__release${id === release ? ' doc-install__release--default' : ''}" data-release="${id}">${commands(names.map(name => name === 'material' ? specifier : name).join(' '))}</div>`).join('')
    : commands(names.join(' '));
  return `<div class="doc-install"><div class="doc-install__bar"><div class="doc-install__switches">${options}</div>` +
    `<button type="button" class="doc-install__copy">Copy</button></div>${body}</div>\n`;
}

/** A fence's language as highlight.js names it; nothing for a fence without one. */
const LANGUAGES: Record<string, string> = { ts: 'typescript', js: 'javascript', html: 'xml', sh: 'bash', shell: 'bash', svelte: 'xml', vue: 'xml' };
function codeLanguage(lang = ''): string {
  const name = lang.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  const language = LANGUAGES[name] ?? name;
  return language && hljs.getLanguage(language) ? language : '';
}

/** A code block's accessible name, from its language: scrollable blocks are keyboard-focusable in every browser. */
export const codeLabel = (language: string): string => (language ? `${hljs.getLanguage(language)?.name ?? language} code` : "Code");
/**
 * A page's summary: the first sentence of its opening paragraph, which the page
 * template makes "what the component is", as plain text.
 */
function docSummary(slug: string): string {
  const source = readFileSync(resolve(root, documentFile(slug)), 'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  const paragraph = source.split(/\r?\n\s*\r?\n/).map(block => block.trim()).find(block => block && !/^(#|```|<|\||>|-|\*|\d+\.)/.test(block)) ?? '';
  const text = paragraph.replace(/\s+/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*_]/g, '');
  return (/^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text).trim();
}
const entry = (slug: string) => ({ slug, name: componentName(slug), href: docHref(slug), summary: docSummary(slug) });
export const frameworkCards = frameworkGuides.filter(({ slug }) => !isOwnApi(slug)).map(({ slug }) => entry(slug));
export const ownApiCards = frameworkGuides.filter(({ slug }) => isOwnApi(slug)).map(({ slug }) => entry(slug));
const developOverview = { name: 'Develop overview', href: '/develop/' };
const developMenu = DEVELOP.map(item => typeof item === 'string' ? entry(item) : {
  // Develop's groups start open (the owner, 2026-12-04).
  name: item.name, id: item.id, items: item.slugs.map(entry), expanded: true,
  ...'overview' in item ? { overview: entry(item.overview), href: docHref(item.overview) } : {},
});
export const developDrawer = [developOverview, ...developMenu];
export const developOrder = [developOverview, ...developMenu.flatMap(item =>
  'items' in item ? [...item.overview ? [item.overview] : [], ...item.items] : [item])];
/** Develop's overview: a group per parent; Frameworks' own page holds the four. */
export const developOverviewGroups = developMenu.map(item => 'items' in item
  ? { label: item.name, items: [...item.overview ? [item.overview] : [], ...item.items] } : { label: item.name, items: [item] });
export const stylesGuides = STYLES.map(entry);
export const isStylesGuide = (path: string) => stylesGuides.some(guide => guide.href === path);
export const guideGroups = [
  { label: 'Get started', items: START.map(entry) },
  ...developOverviewGroups,
  { label: 'Styles', items: stylesGuides },
  { label: 'Why material', items: [entry('why-material')] },
];
export const addonDocGroup = { label: 'Add-ons', items: addonDocSlugs.map(entry).sort((a, b) => a.name.localeCompare(b.name, 'en')) };
/** The components' documents, by group: their Develop tabs now, no longer Docs pages. */
export const componentDocGroups = Object.entries(groups).map(([label, items]) => ({ label, items: items.filter(slug => slugs.has(slug) && !isHiddenComponent(slug)).map(entry) })).filter(group => group.items.length);
/** Docs' own groups after the guides: none, an add-on's documentation is its own tabs (the owner, 2026-11-29). */
export const docGroups: (typeof addonDocGroup)[] = [];
/** Code, highlighted as the docs highlight it (highlight.js, the site's syntax.css colours). */
export const highlightCode = (code: string, language: string): string =>
  `<code class="hljs language-${language}">${hljs.highlight(code, { language }).value}</code>`;
export function escapeHTML(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}
/**
 * Facts a document quotes from the installed material package, so a release cannot leave the
 * page behind: `{{material.version}}`, `{{material.sizes}}` (the README's CI-measured size
 * table, between its `<!-- sizes -->` markers) and `{{material.stylesheet}}` (the full
 * stylesheet's gzip size from that table, in whole kB). A missing table fails the build.
 */
let facts: Record<string, string> | undefined;
const libraryFacts = (): Record<string, string> => {
  if (facts) return facts;
  const readme = readFileSync(resolve(root, 'node_modules/material/README.md'), 'utf8');
  const sizes = /<!-- sizes -->\r?\n([\s\S]*?)\r?\n<!-- \/sizes -->/.exec(readme)?.[1]?.trim();
  if (!sizes) throw new Error('node_modules/material/README.md has no <!-- sizes --> table');
  const stylesheet = /^\|\s*`material\/styles`, the full stylesheet\s*\|\s*([\d.]+) kB\s*\|$/m.exec(sizes)?.[1];
  if (!stylesheet) throw new Error('The material README size table has no full stylesheet row');
  // material's per-component measurement (src/server/material-sizes.ts): the Bundle size guide.
  const installed = installedPreviewMaterial(root);
  // A source build has no release measurement. Keep the table labeled with the release it measures.
  const preview = process.env.MD3_PREVIEW === 'next' || validSourceCommit(installed.md3PreviewCommit);
  const measured = materialSizes(preview ? undefined : installed.version);
  const row = (name: string) => measured.rows.find(entry => entry.name === name)!;
  // The home page's three figures, as sizes.ts has them: the components shown, the core, and the least one adds.
  const shown = measured.rows.filter(entry => entry.slug);
  const kb = (cell: string) => Math.abs(Number.parseFloat(cell));
  return facts = { version: libraryVersion(), sizes, count: String(shown.length), core: kb(row('core').gzip).toFixed(1), least: Math.min(...shown.map(entry => kb(entry.vsCore))).toFixed(1), stylesheet: String(Math.round(Number(stylesheet))),
    sizeTable: sizeTableMarkdown(measured.version), sizeVersion: measured.version, sizeCommit: measured.commit, sizeDate: measured.date,
    sizeCore: row('core').gzip, sizeAll: row('all').gzip, sizeButton: row('button').gzip, sizeButtonCore: row('button').vsCore, sizeCount: String(measured.rows.filter(entry => entry.name !== 'core' && entry.name !== 'all').length) };
};
const withLibraryFacts = (source: string): string => source.includes('{{material.')
  ? source.replace(/\{\{material\.(\w+)\}\}/g, (token, name: string) => {
    const value = libraryFacts()[name];
    if (value === undefined) throw new Error(`Unknown document fact ${token}`);
    return value;
  })
  : source;
/** A document's markdown, without its front matter, with the library's facts filled in. */
export const documentSource = (slug: string): string => {
  const source = withLibraryFacts(readFileSync(resolve(root, documentFile(slug)), 'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, ''));
  return withAccessibility(slug, slug === 'performance' ? withHeapBudgets(source, libraryVersion()) : source);
};
/** One document's heading ids, in order: a slug of the title, numbered when it repeats. */
export function headingIds(): (text: string) => { title: string; id: string } {
  const ids = new Map<string, number>();
  return text => {
    const title = text.replace(/[`*_]/g, '');
    const base = title.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-') || 'section';
    const count = ids.get(base) ?? 0; ids.set(base, count + 1);
    return { title, id: count ? `${base}-${count}` : base };
  };
}
let guideHeadings: Record<string, string[]> | undefined;
/** A fragment never reaches the server. Resolve old bookmarks before the guide paints. */
export function frameworkNavigationBoot(guide?: FrameworkGuide): string {
  guideHeadings ??= Object.fromEntries(frameworkGuides.map(({ slug, id }) => {
    const headingId = headingIds();
    return [id, new Marked().lexer(documentSource(slug)).flatMap(token => token.type === 'heading' ? [headingId(token.text).id] : [])];
  }));
  const json = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c');
  if (guide) {
    const prefix = `${guide.id}-`;
    return `<script>(() => {
      let hash;
      try { hash = decodeURIComponent(location.hash.slice(1)); } catch { return; }
      const prefix = ${json(prefix)};
      const heading = hash.slice(prefix.length);
      if (hash.startsWith(prefix) && ${json(guideHeadings[guide.id])}.includes(heading)) {
        history.replaceState(history.state, '', '#' + encodeURIComponent(heading));
      }
    })();</script>`;
  }
  const options = frameworkGuides.map(item => ({ id: item.id, path: frameworkGuideHref(item), headings: guideHeadings![item.id] }));
  return `<script id="framework-bookmarks" type="application/json" data-page-head>${json(options)}</script>
  <script>(() => {
    let saved = null;
    try { saved = localStorage.getItem('md3-example-framework'); } catch {}
    const guides = JSON.parse(document.getElementById('framework-bookmarks').textContent);
    const landing = (${frameworkBookmarkHref.toString()})(new URL(location.href), guides, saved);
    if (landing) location.replace(landing);
  })();</script>`;
}
/** A page's front matter (created, updated, status, and an optional description), as vlist.io's docs carry it. */
export function documentMeta(slug: string): Record<string, string> {
  const head = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(readFileSync(resolve(root, documentFile(slug)), 'utf8'))?.[1] ?? '';
  return Object.fromEntries(head.split(/\r?\n/).map(line => /^([a-z]+):\s*(.*)$/.exec(line.trim())).filter(Boolean).map(match => [match![1]!, match![2]!.trim()]));
}
const STATUS: Record<string, string> = { draft: 'Draft', review: 'In review', published: 'Published' };
const formatDate = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
/** The status badge and the date under a page's title. */
function metaHtml(meta: Record<string, string>): string {
  // What the page belongs to, beside its status: a line above the title read as a kicker (the owner, 2026-12-04).
  const parts: string[] = ['<span class="meta__item">Material Design 3 Expressive</span>'];
  if (meta.status) parts.push(`<span class="meta__badge meta__badge--${STATUS[meta.status] ? meta.status : 'draft'}">${escapeHTML(STATUS[meta.status] ?? meta.status)}</span>`);
  const date = meta.updated ?? meta.created;
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) parts.push(`<span class="meta__item">${meta.updated ? 'Updated' : 'Created'} <time datetime="${date}">${formatDate(date)}</time></span>`);
  return parts.length > 1 ? `<div class="meta">${parts.join('')}</div>` : '';
}
/** Markdown to HTML, with examples, heading ids and links to the documents' pages. */
export function renderMarkdown(source: string, guide?: FrameworkGuide) {
  const toc: { title: string; id: string }[] = [];
  const headingId = headingIds();
  const parser = new Marked();
  let tableLabel = 'Table';
  // The page's `example` blocks follow the reader's framework, which the chips at the top
  // of the page pick (document.eta): the same choice as the playgrounds.
  let examples = false;
  parser.use({ renderer: {
    code(token: Tokens.Code) {
      if (token.lang === 'example') {
        examples = true;
        return renderExample(token.text, guide?.id);
      }
      if (token.lang === 'install') return renderInstall(token.text);
      // Every other block highlighted like the examples: the fence's first word is the
      // language (after it come docs:check's flags, such as `fragment`).
      const language = codeLanguage(token.lang);
      const body = language ? hljs.highlight(token.text, { language }).value : escapeHTML(token.text);
      return `<pre tabindex="0" role="group" aria-label="${escapeHTML(codeLabel(language))}"><code class="hljs${language ? ` language-${language}` : ''}">${body}</code></pre>\n`;
    },
    heading(this: { parser: { parseInline: (tokens: Tokens.Generic[]) => string } }, token: Tokens.Heading) {
      const { title, id } = headingId(token.text);
      if (token.depth === 2) toc.push({ title, id });
      const legacy = guide ? `<span id="${guide.id}-${id}" class="doc-anchor-alias" aria-hidden="true"></span>` : '';
      const heading = this.parser.parseInline(token.tokens);
      // Remove inline markup while preserving the renderer's HTML entities.
      tableLabel = heading.replace(/<[^>]*>/g, '').trim().replaceAll('"', '&quot;') || 'Table';
      return `<h${token.depth} id="${id}">${legacy}${heading}</h${token.depth}>\n`;
    },
    table(token: Tokens.Table) {
      // The box scrolls sideways when the table is wider than its column.
      return `<div class="md-table" tabindex="0" role="region" aria-label="${tableLabel}">${Renderer.prototype.table.call(this, token)}</div>\n`;
    },
    link(this: { parser: { parseInline: (tokens: Tokens.Generic[]) => string } }, token: Tokens.Link) {
      let href = token.href;
      const local = /^(?:\.\/)?([a-z0-9-]+)\.md(?:#([\w-]+))?$/.exec(href);
      if (local) {
        // The old sheet API was replaced by bottom-sheet and side-sheet.
        const target = local[1] === 'sheet' ? 'bottom-sheet' : local[1]!;
        href = docAnchorHref(target, local[2] ?? '');
      }
      if (/^\s*(javascript|data|vbscript):/i.test(href)) return this.parser.parseInline(token.tokens);
      return `<a href="${escapeHTML(href)}"${token.title ? ` title="${escapeHTML(token.title)}"` : ''}>${this.parser.parseInline(token.tokens)}</a>`;
    },
  } });
  const html = parser.parse(source) as string;
  return { html, toc, examples };
}

/** Framework-specific blocks in a guide's markdown (installation.md): `<div data-for-framework="react">`. */
const hasFrameworkBlocks = (source: string) => /data-for-framework=/.test(source);

/** Links into a hidden section (src/shared/visibility.ts) render as their text, so the
 * documents keep their wording and the links return when the section is published. */
export function unlinkHidden(html: string): string {
  return html.replace(/<a href="(\/(?:addons|styles|specs|components\/[a-z-]+\/(?:specs|playground))\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (link, href: string, text: string) => isHiddenPath(href) ? text : link);
}
export function renderDocument(slug: string) {
  if (!slugs.has(slug)) return null;
  const source = documentSource(slug);
  const guide = frameworkGuide(slug);
  const rendered = renderMarkdown(source, guide);
  const { toc, examples } = rendered;
  const ownFramework = guide
    ? new HTMLRewriter().on('[data-for-framework]', { element(element) {
      if (element.getAttribute('data-for-framework') === guide.id) element.removeAttribute('data-for-framework');
      else element.remove();
    } }).transform(rendered.html)
    : rendered.html;
  const html = unlinkHidden(ownFramework);
  // The metadata sits under the title
  const meta = documentMeta(slug);
  const withMeta = html.replace(/(<\/h1>\n?)/, `$1${metaHtml(meta)}`);
  const summary = docSummary(slug);
  // The meta description: the summary, unless the front matter gives a shorter one for
  // search results, which show about 160 characters.
  return {
    html: withMeta, toc, title: componentName(slug), summary, description: meta.description ?? summary,
    // A dedicated guide renders its own framework before paint.
    frameworks: !guide && (examples || hasFrameworkBlocks(source)),
  };
}
