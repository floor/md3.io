import { GET_STARTED_HREF, getStartedSections } from './get-started';
// Site search: one MiniSearch index over the components, the docs and the
// examples, built once when the server starts. GET /api/search?q= reads it.
//
//   - Components: name, group, description, and from the element: its <m-*> tag
//     and its children's, the framework component names, every attribute and event.
//   - Docs:       every markdown document, one entry per section, so a match in a
//                 section links to its heading's anchor.
//   - Styles:     the Styles pages, with the colour roles and type scale roles they list.
import MiniSearch, { type SearchResult as Hit } from 'minisearch';
import { Marked, type Token } from 'marked';
import { componentFamilyOf } from './component-directory';
import { componentName, designTokensPages, isGuide, docSlugs, documentSource, headingIds, docHref, isStylesGuide, isStartGuide, coreOrder, startOrder, stylesGuides } from './content';
/** The guides' reading order, Get started's then Core's: the earlier of two guides is the more primary. */
// Styles' CSS guides read after Core, in their drawer's order (Stylesheets, Custom properties, Tailwind CSS).
const readingOrder = new Map([...startOrder, ...coreOrder, ...stylesGuides].map((item, index) => [item.href, index]));
/** A guide's former or plain names, found as its title is: Custom properties was Theming until 2026-12-23. */
const guideTags: Record<string, string> = { 'custom-properties': 'theme theming' };
const orderOf = (page: string) => readingOrder.get(page) ?? Infinity;
import { elementMeta } from './elements-meta';
import { isHiddenComponent } from '../shared/visibility';
import { components, componentDeprecations, componentSlugs, isComponent } from '../shared/components';
import { addonSlugs, addonsPublic, isAddon, isAddonPath, isListedAddon, isUnlistedAddonPath, playgroundHref } from '../shared/addons';
import { specsPublic, stylesPublic } from '../shared/visibility';
import { isOptionalAddonAvailable } from '../shared/addon-availability';
import { stylePages } from './styles';
import { colorGroups, shapeScale, typescale } from './tokens';
import { themes } from '../shared/button';

// Develop is a component's tab (its API), no longer a rail section: Core holds the guides (the owner, 2026-12-22).
export const SECTIONS = ['Components', 'Add-ons', 'Styles', 'Core', 'Develop', 'Get started', 'Why material'] as const;
type Section = (typeof SECTIONS)[number];

interface IndexDocument {
  id: string;
  section: Section;
  /** The page's title: the component, the document or the example. */
  title: string;
  /** The docs section's heading; empty for the page itself. */
  heading: string;
  group: string;
  description: string;
  /** Tag names: `m-dialog`, children's tags, the slug. */
  tags: string;
  /** API names: attributes, events, framework components, the factory. */
  api: string;
  body: string;
  url: string;
  /** The page the entry belongs to: one result per page. */
  page: string;
}

export interface SearchResult {
  title: string;
  url: string;
  section: Section;
  group: string;
  snippet: string;
  /** The words matched, for the dialog to highlight. */
  terms: string[];
}

const DEFAULT_LIMIT = 10;
const SNIPPET_LENGTH = 120;

// A hyphenated word is a term of its own (`peek-height`, `m-menu-item`) and its
// parts are too, so both `peek-height` and `peek` find the bottom sheet.
export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  for (const [word] of text.matchAll(/[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu)) {
    tokens.push(word);
    if (word.includes('-')) tokens.push(...word.split('-').filter(part => part.length > 1));
  }
  return tokens;
}

const pascal = (name: string): string => name.replace(/(?:^|-)([a-z])/g, (_, c: string) => c.toUpperCase());

/** Markdown or HTML as plain text: code blocks dropped, inline code kept. */
function plainText(source: string): string {
  return source
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*\|?[\s:|-]+\|?\s*$/gm, '')
    .replace(/\|/g, ' ')
    .replace(/(\*{1,3}|~~)/g, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function componentDocuments(): IndexDocument[] {
  return [...componentSlugs.filter(slug => !isHiddenComponent(slug)), ...(addonsPublic ? addonSlugs.filter(isListedAddon) : [])].map(slug => {
    const addon = isAddon(slug);
    const href = playgroundHref(slug);
    const component = components[slug];
    const meta = elementMeta(slug);
    const elements = meta ? [meta.name, ...(meta.children ? [meta.children.name] : [])] : [];
    return {
      id: `components:${slug}`, section: addon ? 'Add-ons' : 'Components', title: component.name, heading: '', group: componentDeprecations[slug] ? 'Deprecated' : addon ? 'Add-on' : componentFamilyOf(slug)?.name ?? 'Component',
      description: component.description,
      // Both name forms, so "checkboxes" finds Checkbox and "buttons" finds Buttons.
      tags: [slug, ...nameForms(component.name), ...elements.map(name => `m-${name}`)].join(' '),
      api: [
        component.factory,
        ...(slug === 'app-bar' ? ['createTopAppBar'] : slug === 'navigation-drawer' ? ['createDrawer'] : []),
        ...elements.flatMap(name => [pascal(name), `M${pascal(name)}`]),
        ...Object.keys(meta?.attributes ?? {}),
        ...(meta?.events ?? []),
      ].join(' '),
      body: '', url: href, page: href,
    };
  });
}

/** One entry for a document's introduction, one for each section, with its anchor. */
function docDocuments(): IndexDocument[] {
  const lexer = new Marked();
  const sources = docSlugs.filter(slug => (addonsPublic || !isAddonPath(docHref(slug))) && !isUnlistedAddonPath(docHref(slug)) && (!isAddonPath(docHref(slug)) || isOptionalAddonAvailable(slug))).map(slug => ({
    key: slug, title: componentName(slug), page: docHref(slug),
    group: isComponent(slug) && componentDeprecations[slug] ? 'Deprecated' : isGuide(slug) ? 'Docs' : isAddon(slug) ? 'Add-on' : componentFamilyOf(slug)?.name ?? 'Component',
    source: documentSource(slug),
    url: (id: string) => id ? `${docHref(slug)}#${id}` : docHref(slug),
  }));
  return sources.flatMap(({ key: slug, title, page, group, source, url }) => {
    const headingId = headingIds();
    const sections: { heading: string; id: string; text: string[] }[] = [{ heading: '', id: '', text: [] }];
    for (const token of lexer.lexer(source) as Token[]) {
      if (token.type === 'heading') {
        // Every heading takes an id, as the rendered page numbers them.
        const { title: heading, id } = headingId(token.text);
        if (token.depth > 1) sections.push({ heading, id, text: [] });
      }
      else if (token.type !== 'code') sections.at(-1)!.text.push(token.raw);
    }
    const intro = plainText(sections[0]!.text.join('\n'));
    return sections.map(({ heading, id, text }, index): IndexDocument => ({
      id: `docs:${slug}${id ? `#${id}` : ''}`, section: isStartGuide(slug) ? 'Get started' : slug === 'why-material' ? 'Why material' : isStylesGuide(docHref(slug)) ? 'Styles' : isGuide(slug) ? 'Core' : 'Develop', title: index ? '' : title, heading, group,
      description: index ? '' : intro.slice(0, 200), tags: index ? '' : guideTags[slug] ?? '', api: '',
      body: plainText(text.join('\n')), url: url(id), page,
    }));
  });
}

/** The Styles pages; the colour and typography pages list their roles, spaced and hyphenated. */
function styleDocuments(): IndexDocument[] {
  const roleWords = (role: string) => `${role} ${role.replaceAll('-', ' ')}`;
  const extra: Record<string, { api: string; body: string }> = {
    '/styles/': { api: '', body: 'Shape your own Material: theme builder, live preview, export theme CSS, share link. Color, typography, shape. Coming: elevation, motion, states, icons.' },
    '/styles/shape/': {
      api: Object.keys(shapeScale).map(step => `--mtrl-sys-shape-corner-${step}`).join(' '),
      body: `Shape, corner radius, border radius, rounded corners, roundness. ${Object.keys(shapeScale).map(roleWords).join(', ')}.`,
    },
    '/styles/themes/': {
      api: 'material/theme/variants createSchemeByName applyScheme data-theme data-theme-mode data-theme-contrast',
      body: `Color system, themes, theme builder, light scheme, dark scheme, tonal palettes, seed color, Material Theme Builder. ${themes.map(name => name.replaceAll('-', ' ')).join(', ')}.`,
    },
    '/styles/color/': {
      api: colorGroups.flatMap(group => group.roles.map(role => `--mtrl-sys-color-${role}`)).join(' '),
      body: `Color roles, themes, light and dark, WCAG contrast. ${colorGroups.map(group => `${group.label}: ${group.roles.map(roleWords).join(', ')}.`).join(' ')}`,
    },
    '/styles/color-lab/': {
      api: 'material/theme material/theme/variants material/theme/image createScheme createSchemeByName applyScheme sourceColorFromImage',
      body: 'Colour lab color lab runtime dynamic colour seed image HCT tonal spot vibrant expressive fidelity content neutral monochrome contrast tokens copy CSS JavaScript.',
    },
    '/styles/typography/': {
      api: typescale.flatMap(style => [`mtrl-${style.role}`, `--mtrl-sys-typescale-${style.role}-font-size`]).join(' '),
      body: `Typography, type scale, typescale, font, font size, line height, weight, tracking. ${typescale.map(style => roleWords(style.role)).join(', ')}.`,
    },
  };
  return stylePages.map(page => ({
    id: `styles:${page.href}`, section: 'Styles', title: page.title, heading: '', group: 'Styles',
    description: page.description, tags: page.title.toLowerCase(), ...(extra[page.href] ?? { api: '', body: '' }),
    url: page.href, page: page.href,
  }));
}

/** Core's Design tokens: its overview, Reference and Coverage, each found by the section's name too. */
function tokenDocuments(): IndexDocument[] {
  return designTokensPages.map(({ slug, name, href, summary }) => ({
    id: `core:${slug}`, section: 'Core', title: name.startsWith('Design tokens') ? name : `Design tokens ${name.toLowerCase()}`, heading: '', group: 'Docs',
    description: summary, tags: 'design tokens token specs conformance', api: '', body: '', url: href, page: href,
  }));
}

const started = performance.now();
const startDocument: IndexDocument = { id: 'get-started', section: 'Get started', title: 'Get started', heading: '', group: 'Get started', description: 'Install material, choose your framework and theme the components.', tags: 'installation npm bun pnpm yarn', api: '', body: getStartedSections.map(section => `${section.title} ${section.text} ${section.cards.map(card => card.name).join(' ')}`).join(' '), url: GET_STARTED_HREF, page: GET_STARTED_HREF };
const documents = [startDocument, ...componentDocuments(), ...(stylesPublic ? styleDocuments() : []), ...(specsPublic ? tokenDocuments() : []), ...docDocuments()];
const titles = new Map(documents.filter(document => document.title).map(document => [document.page, document.title]));

const index = new MiniSearch<IndexDocument>({
  fields: ['title', 'tags', 'api', 'heading', 'group', 'description', 'body'],
  storeFields: ['section', 'heading', 'group', 'description', 'tags', 'api', 'body', 'url', 'page'],
  tokenize,
  searchOptions: {
    boost: { title: 10, tags: 6, api: 6, heading: 4, description: 3, group: 2, body: 1 },
    prefix: term => term.length > 2,
    fuzzy: term => (term.length > 4 ? 0.2 : false),
  },
});
index.addAll(documents);
console.log(`Search index: ${documents.length} entries, ${index.termCount} terms, built in ${Math.round(performance.now() - started)} ms`);

/** The component's tag and the tags and API names matched, or its description. */
function componentSnippet(hit: Hit, terms: string[]): string {
  const matches = (name: string) => terms.some(term => tokenize(name.toLowerCase()).includes(term));
  const tags = (hit.tags as string).split(' ').filter(name => name.startsWith('m-')).map(tag => `<${tag}>`);
  const names = [...tags, ...(hit.api as string).split(' ')].filter(matches);
  return names.length ? [...new Set([tags[0]!, ...names])].join(' · ') : hit.description as string;
}

/** About 120 characters of the body around the first matched term, else the description. */
export function textSnippet(body: string | undefined, description: string | undefined, terms: string[]): string {
  const safeBody = body ?? '';
  const safeDescription = description ?? '';
  const lower = safeBody.toLowerCase();
  const position = terms.map(term => lower.search(new RegExp(`(?<![\\p{L}\\p{N}])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u')))
    .filter(found => found !== -1).sort((a, b) => a - b)[0];
  if (position === undefined) return safeDescription || safeBody.slice(0, SNIPPET_LENGTH);
  let start = Math.max(0, Math.min(position - SNIPPET_LENGTH / 2, safeBody.length - SNIPPET_LENGTH));
  let end = Math.min(safeBody.length, start + SNIPPET_LENGTH);
  if (start > 0) {
    const space = safeBody.indexOf(' ', start);
    if (space !== -1 && space < position) start = space + 1;
  }
  if (end < safeBody.length) {
    const space = safeBody.lastIndexOf(' ', end);
    if (space > position) end = space;
  }
  return `${start > 0 ? '…' : ''}${safeBody.slice(start, end).trim()}${end < safeBody.length ? '…' : ''}`;
}

/**
 * The name people read, and its other number, so a search for either form can
 * prefer that component. "Buttons" is already plural; "Checkbox" is singular.
 */
export function nameForms(name: string): [string, string] {
  const lower = name.toLowerCase();
  const words = lower.split(' ');
  const last = words.at(-1)!;
  const irregularSingular: Record<string, string> = { checkboxes: 'checkbox', searches: 'search', switches: 'switch' };
  const irregularPlural: Record<string, string> = { checkbox: 'checkboxes', search: 'searches', switch: 'switches' };
  const head = words.slice(0, -1);
  if (last in irregularSingular || (last.endsWith('s') && !last.endsWith('ss'))) {
    const singularLast = irregularSingular[last] ?? last.slice(0, -1);
    return [[...head, singularLast].join(' '), lower];
  }
  return [lower, [...head, irregularPlural[last] ?? `${last}s`].join(' ')];
}

/** A query that is exactly one component's singular or plural name opens that page. */
const exactComponentPage = new Map<string, string>();
for (const slug of componentSlugs.filter(slug => !isHiddenComponent(slug))) {
  const url = `/components/${slug}/`;
  for (const form of nameForms(components[slug].name)) {
    const previous = exactComponentPage.get(form);
    if (previous && previous !== url) throw new Error(`Search name "${form}" is both ${previous} and ${url}`);
    exactComponentPage.set(form, url);
  }
}

/** Ranked results, the best entry of each page, grouped Components · Styles · Develop. */
export function searchSite(query: string, limit = DEFAULT_LIMIT): SearchResult[] {
  const q = query.trim();
  if (!q) return [];
  const ordered = ranked(q, limit);
  // An exact token inside a longer name outranks the component's own plural:
  // "button" in "Button groups" beats "Buttons". When the query is that
  // component's singular or plural name, its own page comes first.
  const own = exactComponentPage.get(q.toLowerCase());
  if (!own) return ordered;
  let index = ordered.findIndex(result => result.url === own);
  if (index < 0) {
    const found = ranked(q, 200).find(result => result.url === own);
    if (!found) return ordered;
    ordered.unshift(found);
    return ordered.slice(0, limit);
  }
  if (index > 0) {
    const [hit] = ordered.splice(index, 1);
    ordered.unshift(hit!);
  }
  return ordered;
}

/** True when a page's title matches the query directly, by prefix ("install" -> "installation"), or by -e/-ing stem ("theme" -> "theming"). */
function titleMatchesQuery(docTitle: string, query: string): boolean {
  if (!docTitle || !query) return false;
  if (docTitle === query || docTitle.startsWith(query)) return true;
  if (!query.includes(' ') && query.length >= 4 && query.endsWith('e') && docTitle.startsWith(`${query.slice(0, -1)}ing`)) return true;
  return false;
}

/** True when a component's API or tag list contains the exact query token (e.g. "peek-height", "MDialog", "m-menu-item"). */
function hasExactApiOrTag(hit: Hit, queryLower: string): boolean {
  if (!queryLower || queryLower.includes(' ')) return false;
  const tokens = `${hit.api as string} ${hit.tags as string}`.toLowerCase().split(/\s+/);
  return tokens.includes(queryLower);
}

/** Normalize hyphens and whitespace alike so "peek-height" matches "Peek height". */
const normalizeHeading = (value: string): string => value.toLowerCase().replace(/[-\s]+/g, ' ').trim();

/** Match tier (higher is stronger): exact title > title stem / exact component API > exact heading > API prefix > heading substring > page root > body. */
function hitTier(hit: Hit, queryLower: string): number {
  const heading = ((hit.heading as string) || '').toLowerCase();
  const isRoot = !heading;
  const docTitle = (titles.get(hit.page as string) ?? '').toLowerCase();
  const normHeading = normalizeHeading(heading);
  const normQuery = normalizeHeading(queryLower);
  if (isRoot && docTitle === queryLower) return 6;
  if (isRoot && titleMatchesQuery(docTitle, queryLower)) return 5;
  if (isRoot && (hit.section as Section) !== 'Components' && ((hit.tags as string) || '').split(' ').includes(queryLower)) return 5;
  if ((hit.section as Section) === 'Components' && hasExactApiOrTag(hit, queryLower)) return 5;
  if (!isRoot && normHeading === normQuery) return 4;
  if ((hit.section as Section) === 'Components' && !queryLower.includes(' ') && queryLower.length >= 3 && `${hit.api as string} ${hit.tags as string}`.toLowerCase().split(/\s+/).some(t => t.startsWith(queryLower))) return 3;
  if (!isRoot && normHeading.includes(normQuery)) return 2;
  if (isRoot) return 1;
  return 0;
}

function compareHits(a: { hit: Hit; tier: number }, b: { hit: Hit; tier: number }): number {
  if (b.tier !== a.tier) return b.tier - a.tier;
  // Within exact-heading matches, prefer the more primary section, then, in one section, the guide that
  // comes first in its reading order ("Theming › Dark mode" before "Tailwind CSS › Dark mode"), before
  // falling back to raw TF-IDF score.
  if (a.tier >= 4) {
    const secDiff = SECTIONS.indexOf(a.hit.section as Section) - SECTIONS.indexOf(b.hit.section as Section);
    if (secDiff !== 0) return secDiff;
    const orderA = orderOf(a.hit.page as string), orderB = orderOf(b.hit.page as string);
    if (orderA !== orderB) return orderA < orderB ? -1 : 1;
  }
  return b.hit.score - a.hit.score;
}

function ranked(query: string, limit: number): SearchResult[] {
  const queryLower = query.toLowerCase();
  const bestByPage = new Map<string, { hit: Hit; tier: number }>();
  for (const hit of index.search(query)) {
    const page = hit.page as string;
    const candidate = { hit, tier: hitTier(hit, queryLower) };
    const prev = bestByPage.get(page);
    if (!prev || compareHits(candidate, prev) < 0) bestByPage.set(page, candidate);
  }
  const top = [...bestByPage.values()]
    .sort(compareHits)
    .slice(0, limit);

  // Order sections by their highest-ranked result so the best match comes first while keeping each section contiguous.
  const sectionFirst = new Map<Section, number>();
  top.forEach(({ hit }, idx) => {
    const section = hit.section as Section;
    if (!sectionFirst.has(section)) sectionFirst.set(section, idx);
  });
  top.sort((a, b) => {
    const sa = sectionFirst.get(a.hit.section as Section)!;
    const sb = sectionFirst.get(b.hit.section as Section)!;
    return sa - sb || compareHits(a, b);
  });

  return top.map(({ hit }) => {
    const terms = [...new Set([...hit.terms, ...hit.queryTerms])];
    const section = hit.section as Section;
    const title = titles.get(hit.page as string) ?? '';
    return {
      title: hit.heading ? `${title} › ${hit.heading as string}` : title,
      url: hit.url as string, section, group: hit.group as string,
      snippet: section === 'Components' ? componentSnippet(hit, terms) : textSnippet(hit.body as string, hit.description as string, terms),
      // A prefix match marks what was typed: `peek` in `peek-height`.
      terms: [...new Set(terms.map(term => hit.queryTerms.find(typed => term.startsWith(typed)) ?? term))],
    };
  });
}
