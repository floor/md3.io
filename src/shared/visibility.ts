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
// The owner, 2026-12-11: "stop hiding the components specs page ... but not the main specs in the main rail
// navigation": a component's Specs tab shows on md3.io too.
// The owner, 2026-12-28: "please make sure the design token core menu is visible": the section, Core's Design tokens
// since 2026-12-23, is published.
export const specsPublic: boolean = true;
export const componentSpecsPublic = true;
// The component playgrounds are not finished (the owner, 2026-11-27): no tab, link or sitemap entry points at them.
// Their pages stay served, unlinked and noindex, for review.
export const playgroundPublic = false;
// The owner, 2026-12-21: "let's make the blog visible on md3.io". Set to false, md3.io hides it again: its pages and
// its feed answer 404 and nothing names them, while next.md3.io (MD3_PREVIEW=next) and `bun run dev` still show it.
const blogOnStableSite: boolean = true;
export const showsBlog = (env: Record<string, string | undefined>): boolean => blogOnStableSite || env.MD3_PREVIEW === 'next' || !!env.MD3_LIVE_RELOAD_PORT;
export const blogPublic = typeof process !== 'undefined' && showsBlog(process.env);
/** The blog's list, a post or the feed. */
export const isBlogPath = (path: string): boolean => path === '/blog' || path.startsWith('/blog/');
// The scaffold is a Core guide (the owner, 2026-12-22): its component pages answer 301 to it, and Components
// does not list it (the owner, 2026-12-26).
const hiddenComponents: ReadonlySet<string> = new Set(['scaffold']);
/** A component not published yet: served for review, never listed, linked or indexed. */
export const isHiddenComponent = (slug: string): boolean => hiddenComponents.has(slug);
const isHiddenComponentPath = (path: string): boolean => isHiddenComponent(/^\/components\/([a-z-]+)\//.exec(path)?.[1] ?? '');

export const isAddonPath = (path: string): boolean => path.startsWith('/addons/');
// The add-ons the site starts with (the owner, 2026-12-20: "we will have 3 component at start: the virtual list, the
// accordeon, the avatar", then "the stepper and the color picker", "and the form"). The others stay served for review,
// never listed, linked or indexed, even under `bun run dev`. A slug here without a page yet is listed once it has one.
const listedAddons: ReadonlySet<string> = new Set(['accordion', 'avatar', 'colorpicker', 'form', 'stepper', 'virtual-list']);
// The device stage (the owner, 2026-12-24: "we keep this only for the next as the component is not in the add-ons
// yet"): an add-on's pages under `bun run dev` and on next.md3.io (MD3_PREVIEW=next), listed with the add-ons there;
// md3.io answers 404 and names it nowhere. On next it is reached by its address, as the Add-ons section is hidden.
export const showsDeviceStage = (env: Record<string, string | undefined>): boolean => env.MD3_PREVIEW === 'next' || !!env.MD3_LIVE_RELOAD_PORT;
export const deviceStagePublic = typeof process !== 'undefined' && showsDeviceStage(process.env);
// The layout builder (the owner, 2027-01-01: it is published when it is finished): Core's Builder page under `bun run dev`
// alone. next.md3.io and md3.io answer 404 and name it nowhere. MD3_BUILDER=1 shows it to the checks.
export const showsBuilder = (env: Record<string, string | undefined>): boolean => !!env.MD3_LIVE_RELOAD_PORT || env.MD3_BUILDER === '1';
export const builderPublic = typeof process !== 'undefined' && showsBuilder(process.env);
export const BUILDER_PATH = '/core/layout/builder/';
export const DEVICE_STAGE_SLUG = 'device-stage';
export const isListedAddon = (slug: string): boolean => listedAddons.has(slug) || (slug === DEVICE_STAGE_SLUG && deviceStagePublic);
/** An add-on's page, any tab, whose add-on is not listed. */
export const isUnlistedAddonPath = (path: string): boolean => {
  const slug = /^\/addons\/([a-z-]+)\//.exec(path)?.[1];
  return slug !== undefined && !isListedAddon(slug);
};
/** An older Styles page: the overview and the CSS guides (Stylesheets, Custom properties, Tailwind CSS) are published,
 *  and /styles/*.css are the site's own stylesheets. */
const publishedStylesPages: ReadonlySet<string> = new Set(['/styles/', '/styles/stylesheets/', '/styles/custom-properties/', '/styles/tailwind/']);
export const isStylesPath = (path: string): boolean => path.startsWith('/styles/') && !publishedStylesPages.has(path) && !path.endsWith('.css');
export const isComponentSpecsPath = (path: string): boolean => /^\/components\/[a-z-]+\/specs\/$/.test(path);
// Specs is Core's Design tokens since 2026-12-23 (src/server/content.ts, designTokensPath); /specs/ answers 301.
export const isSpecsPath = (path: string): boolean => path.startsWith('/core/design-tokens/') || path.startsWith('/specs/') || isComponentSpecsPath(path);
export const isPlaygroundPath = (path: string): boolean => /^\/components\/[a-z-]+\/playground\/$/.test(path);
/** A page of a hidden section: served, never linked, not indexed. */
export const isHiddenPath = (href: string): boolean => {
  const path = href.replace(/[?#].*$/, '');
  return (!addonsPublic && isAddonPath(path)) || isUnlistedAddonPath(path) || (!stylesPublic && isStylesPath(path)) || (!specsPublic && isSpecsPath(path) && !isComponentSpecsPath(path)) || (!componentSpecsPublic && isComponentSpecsPath(path)) || (!playgroundPublic && isPlaygroundPath(path)) || isHiddenComponentPath(path);
};
