/**
 * Sections the site does not publish yet (the owner, 2026-11-21: "the components are not
 * finished"). While a section is hidden nothing links to it: no
 * navigation entry, docs sidebar group, search result, sitemap entry or
 * pager step. Its pages still answer for review, marked noindex. Flip to true to publish.
 */
// The add-ons are being built (the owner, 2026-11-27): shown only under `bun run dev`, whose scripts/dev.ts
// alone sets MD3_LIVE_RELOAD_PORT; md3.io, the tests and the browser checks see the published site.
// Browser code imports this file too (through shared/addons.ts), where there is no process: there it is false,
// and nothing in the browser decides by it.
export const addonsPublic = typeof process !== 'undefined' && !!process.env?.MD3_LIVE_RELOAD_PORT;
// The owner, 2026-11-24: "hide the styles menu as it is messy and not finished".
// The rail's Styles holds the pages that are ready (2026-12-01); the older ones show only under `bun run dev`, for review.
export const stylesPublic = typeof process !== 'undefined' && !!process.env?.MD3_LIVE_RELOAD_PORT;
// The owner, 2026-11-26 (FLO-1607): the specs matrix is reviewed by the owner before it is public. A component's
// Specs tab shows under `bun run dev` (2026-12-01). The owner, 2026-12-08: "Can we make the specs page of the
// components visible in next.md3.io?" — a component's Specs tab also shows on the next preview
// (MD3_PREVIEW=next); the /specs/ section (Overview, Matrix, Coverage) stays dev-only for the owner's review.
export const componentSpecsVisible = (env: Readonly<Record<string, string | undefined>>): boolean => !!env.MD3_LIVE_RELOAD_PORT || env.MD3_PREVIEW === 'next';
export const specsPublic = typeof process !== 'undefined' && !!process.env?.MD3_LIVE_RELOAD_PORT;
export const componentSpecsPublic = typeof process !== 'undefined' && !!process.env && componentSpecsVisible(process.env);
// The component playgrounds are not finished (the owner, 2026-11-27): no tab, link or sitemap entry points at them.
// Their pages stay served, unlinked and noindex, for review.
export const playgroundPublic = false;
// The owner, 2026-12-06: "hide scaffold for the production, keep it visible locally". Its page shows only under
// `bun run dev`; md3.io, the tests and the browser checks see the site without it.
export const scaffoldPublic = typeof process !== 'undefined' && !!process.env?.MD3_LIVE_RELOAD_PORT;
const hiddenComponents: ReadonlySet<string> = new Set(scaffoldPublic ? [] : ['scaffold']);
/** A component not published yet: served for review, never listed, linked or indexed. */
export const isHiddenComponent = (slug: string): boolean => hiddenComponents.has(slug);
const isHiddenComponentPath = (path: string): boolean => isHiddenComponent(/^\/components\/([a-z-]+)\//.exec(path)?.[1] ?? '');

export const isAddonPath = (path: string): boolean => path.startsWith('/addons/');
/** An older Styles page: the overview and Theming are published, and /styles/*.css are the site's own stylesheets. */
export const isStylesPath = (path: string): boolean => path.startsWith('/styles/') && !['/styles/', '/styles/theming/'].includes(path) && !path.endsWith('.css');
export const isComponentSpecsPath = (path: string): boolean => /^\/components\/[a-z-]+\/specs\/$/.test(path);
export const isSpecsPath = (path: string): boolean => path.startsWith('/specs/') || isComponentSpecsPath(path);
export const isPlaygroundPath = (path: string): boolean => /^\/components\/[a-z-]+\/playground\/$/.test(path);
/** A page of a hidden section: served, never linked, not indexed. */
export const isHiddenPath = (href: string): boolean => {
  const path = href.replace(/[?#].*$/, '');
  return (!addonsPublic && isAddonPath(path)) || (!stylesPublic && isStylesPath(path)) || (!specsPublic && isSpecsPath(path) && !isComponentSpecsPath(path)) || (!componentSpecsPublic && isComponentSpecsPath(path)) || (!playgroundPublic && isPlaygroundPath(path)) || isHiddenComponentPath(path);
};
