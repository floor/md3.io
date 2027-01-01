import { AsyncLocalStorage } from 'node:async_hooks';
import { shareFrameworkLogos } from './src/server/shared-logos';
import { loadPreviewMetadata, previewResponse, type PreviewMetadata } from './src/server/next-preview';
import { previewToolbar } from './src/server/preview-toolbar';
import { guidelinesFullName, composeFullName } from './src/server/specs-references';
import { GET_STARTED_HREF, getStartedHtml, getStartedMarkdown } from './src/server/get-started';
import { withDocsFigures } from './src/server/docs-figures';
import { drawPatterns } from './src/server/pattern-render';
import { themeBootScript, THEME_COLORS, isMoreColor, THEME_STYLES, THEME_CONTRASTS, themeLabel, resolveTheme } from './src/shared/theme-choice';
import { renderOnThisPage, type ContentsItem } from './src/server/on-this-page';
import { FRAMEWORKS } from './src/shared/frameworks';
import { Eta } from 'eta';
import { resolve, extname, sep } from 'node:path';
import { DAY_CACHE, IMMUTABLE_CACHE, SHORT_CACHE, isImmutableAsset, isStockThemeSheet, loadAssetManifest } from './src/server/assets';
import { rewriteLocalPhotos } from './src/server/photos';
import { HtmlCache, htmlCacheKey, isCacheableHtmlResponse } from './src/server/html-cache';
import { headerAttributes, headerPattern, headerSet, type HeaderPlace } from './src/server/header-sets';
import { builderEntry, root, componentName, documentMeta, docHref, guideAt, movedDoc, movedGuide, docSlugs, guideGroups, isGuide, renderDocument, renderMarkdown, renderInstall, coreDrawer, coreOrder, coreOverview, designTokensPath, stylesMenu, stylesGuideGroups, coreOverviewGroups, startDrawer, stylesGuides, isStylesGuide, frameworkCards, frameworkGuides, frameworkGuideHref, frameworksPath, frameworkNavigationBoot } from './src/server/content';
import { themes } from './src/shared/button';
import { SCENE_WIDTH } from './src/shared/hero-scene';
import { components, componentDeprecations, componentIcons, componentSlugs, isComponent } from './src/shared/components';
import { addons, addonSlugs, addonsPublic, isAddon, isListedAddon, playgroundHref, retiredAddons, upcomingAddons } from './src/shared/addons';
import { BUILDER_PATH, DEVICE_STAGE_SLUG, blogPublic, builderPublic, componentSpecsPublic, deviceStagePublic, isBlogPath, isHiddenComponent, isHiddenPath, playgroundPublic, stylesPublic, specsPublic } from './src/shared/visibility';
import { specsComponent, specsCoverage, specsCoverageRows, specsIndex, specsList, specsRows, specsSummary, specsVersions, loadMatrix } from './src/server/specs';
import { handleSpecsApi } from './src/server/specs-api';
import { isComposeShown } from './src/server/specs-tokens';
import { idOf } from './src/server/specs-live';
import { renderNavigationTabs } from './src/client/site/navigation-tabs/render';
import { componentDirectory } from './src/server/component-directory';
import { componentOverview } from './src/server/component-overview';
import { FIRST_FIT } from './src/client/playground/render';
import { CLOCK } from './src/shared/clock';
import { hasPropertyOverview, playgroundCodePayload, playgroundHero, postPlayground, propertyOverview } from './src/server/component-properties';
import { serverRender } from './src/server/server-render';
import { homeCode } from './src/server/home-code';
import { componentTabMarkdown, documentMarkdown, llmsFullTxt, llmsTxt, markdownHref } from './src/server/markdown-docs';
import { componentDrawerEntries, drawerItems, renderSectionDrawer } from './src/server/section-drawer';
import { elementMeta } from './src/server/elements-meta';
import { catalogCard, docCard, catalogTokens, catalogVisuals, upcomingCard } from './src/server/catalog';
import { blogFeed, blogGroups, blogHref, blogPostAt, blogPosts, formatShortDate, renderPost } from './src/server/blog';
import { LAYOUT_API, LAYOUT_CODE_API, LONGEST_LAYOUT, builderPage, layoutAnswer, layoutCodeAnswer } from './src/server/builder';
import { readLayout } from './src/shared/builder';
import { DEVICE_STAGE, deviceStageHero, deviceStageOverview, frameBody, frameContent } from './src/server/device-stage';
import { PATTERN_GROUPS, patternsDrawer, patternsGroup, patternsOrder, patternsOverview, patternsSubgroup } from './src/server/patterns';
import { blogArt } from './src/server/blog-art';
import { typographyPage } from './src/server/typography-page';
import { withFigures } from './src/server/accessibility-figures';
import { accessibilitySpec } from './src/server/accessibility';
import { HEADER_SCOPE, frameworkChipsRow, linkedStylesheets, materialPanel, panelMarkup, renderStyles, frameworkLogo } from './src/server/playground-panel';
import { renderElement } from 'material/ssr';
import { offeredReleases, ownRelease, previewNumber, refreshPreviewBuild, refreshProductionBuild, refreshReleases, releaseVersion, setPreviewBuild, switchVersion, watchReleases } from './src/server/releases';
import { searchSite } from './src/server/search';
import { componentSize, treeShaking } from './src/server/sizes';
import { LAB_SEEDS, LAB_VARIANTS, LAB_SAMPLES, LAB_ROLE_GROUPS } from './src/shared/colour-lab';
import { comingStyles, stylePages } from './src/server/styles';
import { builtInThemes } from './src/server/themes';
import { THEME_ROLES } from 'material/core/theme';
import { minifyCss, stylesheetBundles, type StylesheetBundle } from './src/server/css';
import { preloadLinkHeader } from './src/server/early-hints';
import { AA_TEXT, contrastRatio } from './src/shared/color';
import { colorGroups, missingGroups, mtrlVersion, pairFor, themeTokens, contrastThemeTokens, typescale, unloadedFonts, roleUsage, fontWeights, shapeUsage, themeBase } from './src/server/tokens';
import { shapeDrawer, shapeOverview, shapeSection } from './src/server/shape-page';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { externalLinksInNewTab } from './src/server/external-links';
import { jsonForScript, robotsTxt, sitemapXml, structuredData, documentTitle, type ArticleDates } from './src/server/seo';

const previewContext = new AsyncLocalStorage<PreviewMetadata | null>();
const requestUrl = new AsyncLocalStorage<URL>();

/** The home hero's install block, with material's chips to choose the release. */
// The home's time picker card: the scroll variant, fields that snap to a value, inline and without the time
// picker card's phone (the owner, 2026-12-05). The card's own scene shows the dial.
const scrollTimePickerCard = (): string => {
  // Inline: in the page, each choice commits at once, with no dialog, title or buttons (the owner, 2026-12-05).
  const config = { type: 'scroll', format: '12h', orientation: 'vertical', value: 'now', inline: true };
  return catalogCard('timepicker', playgroundHref('timepicker'), false)
    .replace('<div class="catalog-frame catalog-frame--picker"><div class="catalog-frame__screen"><md3-catalog-timepicker></md3-catalog-timepicker></div></div>', `<md3-catalog-timepicker-figure config="${escapeHtml(JSON.stringify(config))}"></md3-catalog-timepicker-figure>`)
    .replace('<p>Time entry on scroll fields, a dial or the keyboard.</p>', '<p>Scroll fields that snap to a value.</p>');
};

const homeInstall = (): string => {
  const preview = previewContext.getStore();
  const release = preview ? 'next' : 'latest';
  return renderElement('m-chips', { class: 'hero__release', selection: 'single', 'selection-required': true, value: release, 'data-site-release': release, 'aria-label': 'Release site' },
    offeredReleases().map(({ id, label, icon }) => `<m-chip value="${id}" icon="${readFileSync(resolve(root, `icons/${icon}.svg`), 'utf8').trim().replaceAll('"', '&quot;')}">${escapeHtml([label, switchVersion(id, releaseVersion(id))].filter(Boolean).join(' '))}</m-chip>`).join(''), renderStyles)
  + renderInstall('material', release)
  // The current site's segment is selected; Preview names the running package.
  // The chosen framework's import under the command, after its logo: an icon button that opens the frameworks' menu,
  // as the playgrounds' code view has (the owner, 2026-12-05). One button per framework, the CSS shows the reader's before paint.
  + `<div class="hero__import-row">${FRAMEWORKS.map(({ id, label }) => `<span class="hero__framework" data-for-framework="${id}">${renderElement('m-icon-button', { variant: 'standard', 'aria-label': `Framework: ${label}`, 'aria-haspopup': 'menu', icon: frameworkLogo(id) }, '', renderStyles)}</span>`).join('')}`
  + homeCode().frameworks.map(({ id, name, imports }) => `<pre class="hero__import" data-for-framework="${id}" tabindex="0" role="group" aria-label="${name} import"><code class="hljs language-javascript">${imports}</code></pre>`).join('') + '</div>';
};

// The home hero's install (the owner, 2026-12-09): the command block as on Get started, then the framework import in
// its own block. The release choice moved to the art's floating toolbar (heroReleaseToolbar).
const heroInstall = (): string => {
  const release = previewContext.getStore() ? 'next' : 'latest';
  return renderInstall('material', release)
    + `<div class="hero__import-block"><div class="hero__import-row">${FRAMEWORKS.map(({ id, label }) => `<span class="hero__framework" data-for-framework="${id}">${renderElement('m-icon-button', { variant: 'standard', 'aria-label': `Framework: ${label}`, 'aria-haspopup': 'menu', icon: frameworkLogo(id) }, '', renderStyles)}</span>`).join('')}`
    + homeCode().frameworks.map(({ id, name, imports }) => `<pre class="hero__import" data-for-framework="${id}" tabindex="0" role="group" aria-label="${name} import"><code class="hljs language-javascript">${imports}</code></pre>`).join('') + '</div></div>';
};
// The release switch on the hero's art: a floating toolbar, one labelled button per release with its version; the
// site's own release is the tonal one. src/client/site/home-release.ts sends the other to the same page on its site.
// An exception to the components rule (the owner, 2026-12-09): the release toolbars hug their XS buttons, the same
// 6px inset on all four sides, so their shadow styles get a small override.
const EVEN_TOOLBAR_CSS = '.mtrl-toolbar__bar{min-height:0!important;padding:6px!important;transition:none!important}';
// The component re-renders its shadow root when it upgrades, so a script puts the style back at once (a microtask, before paint).
const EVEN_TOOLBAR_SCRIPT = `<script>(()=>{const keep=(t,css)=>{const root=t.shadowRoot;if(!root||root.__even)return;root.__even=true;const add=()=>{if(!root.querySelector('style[data-even]')){const s=document.createElement('style');s.setAttribute('data-even','');s.textContent=css;root.append(s);}};add();new MutationObserver(add).observe(root,{childList:true});};for(const t of document.querySelectorAll('.hero__release m-toolbar,#release-toolbar'))keep(t,'${EVEN_TOOLBAR_CSS}');for(const b of document.querySelectorAll('.hero__release m-button'))keep(b,'.mtrl-button--icon{padding-inline:12px!important}');})();</script>`;
const evenToolbar = (html: string): string => html.replace('shadowrootdelegatesfocus="">', () => `shadowrootdelegatesfocus=""><style data-even>${EVEN_TOOLBAR_CSS}</style>`);
const heroReleaseToolbar = (): string => {
  const preview = previewContext.getStore();
  const current = preview ? 'next' : 'latest';
  const buttons = offeredReleases().map(({ id, icon }) => {
    const version = switchVersion(id, id === 'next' && preview ? previewNumber(preview.version, releaseVersion('latest')) : releaseVersion(id));
    const word = id === 'latest' ? 'Stable' : 'Preview';
    // Each button shows its icon and its number alone (the owner, 2026-12-09 and 2026-12-21); the word stays in its accessible name.
    const text = version ?? word, name = [word, version].filter(Boolean).join(' ');
    return renderElement('m-button', { variant: id === current ? 'tonal' : 'text', size: 'xs', icon: readFileSync(resolve(root, `icons/${icon}.svg`), 'utf8').trim(), 'aria-label': name, 'data-release': id, ...(id === current ? { 'data-current': '', 'aria-current': 'page' } : {}) }, escapeHtml(text), renderStyles).replace('shadowrootdelegatesfocus="">', () => `shadowrootdelegatesfocus=""><style data-even>.mtrl-button--icon{padding-inline:12px!important}</style>`);
  }).join('');
  return `<div class="hero__release" data-site-release="${current}">${evenToolbar(renderElement('m-toolbar', { variant: 'floating', 'aria-label': 'Release site' }, 'HERO_RELEASE_ACTIONS', renderStyles)).replace('HERO_RELEASE_ACTIONS', () => buttons)}${EVEN_TOOLBAR_SCRIPT}</div>`;
};

const eta = new Eta({ views: resolve(root, 'src/server/shells'), cache: process.env.NODE_ENV === 'production' });
const commonHeaders = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
// Logical path → content-hashed path. Written by scripts/write-asset-manifest.ts.
// Empty until the first build; the templates' own names are served then.
const assetManifest = loadAssetManifest();
// The site's small icons, inline SVG instead of text glyphs (↗, ←): a Material Symbol from
// icons/ or a brand mark from icons/brands/, sized by .inline-icon and hidden from
// assistive technology (the link text, or the link's aria-label, carries the meaning).
const DIRECTIONAL_ICONS = new Set(['arrow_back', 'arrow_forward']);
const iconCache = new Map<string, string>();
const icon = (name: string): string => {
  let svg = iconCache.get(name);
  if (!svg) {
    svg = readFileSync(resolve(root, 'icons', `${name}.svg`), 'utf8').trim()
      // An arrow along the line points the other way right to left (shell.css).
      .replace(/^<svg /, `<svg class="inline-icon${DIRECTIONAL_ICONS.has(name) ? ' inline-icon--directional' : ''}" focusable="false" `)
      .replace(/ width="24" height="24"/, '');
    if (!svg.includes('aria-hidden')) svg = svg.replace('<svg ', '<svg aria-hidden="true" ');
    iconCache.set(name, svg);
  }
  return svg;
};
// Every theme's two sheets as theme → [main hash, contrast hash] (theme-sheets-template.eta):
// about a tenth of the size of the 38 <link>s it replaces in each page. '' before a build.
// Baseline is in the map too: since the site's own colours take the theme's roles
// at <html data-theme>, the default palette needs its sheet like any other.
const sheetHash = (path: string) => assetManifest[path]?.match(/\.([a-f0-9]{10})\.css$/)?.[1] ?? '';
// Without scripts no theme is chosen (the head's script writes the chosen one): the default theme's sheet, which follows
// the system's dark mode, still gives the page and its material elements their colours (base.eta, noscript).
const noscriptThemeSheet = assetManifest['/dist/material/themes/baseline.css'] ?? '/dist/material/themes/baseline.css';
const themeSheets = JSON.stringify(Object.fromEntries(themes
  .map(theme => [theme, [sheetHash(`/dist/material/themes/${theme}.css`), resolveTheme(theme).color === 'purple' ? sheetHash(`/dist/material/themes/${theme}-contrast.css`) : null]])))
  .replaceAll('<', '\\u003c');
// The header's Themes control, material's own: an icon button server-rendered on every
// page (styled before any script, from the shared element sheets it links), and the
// menu's items inert in a template until the first click loads the menu (site.ts).
// The Color button shows the color itself, a dot, since the rail's Styles destination already has the palette icon
// (the owner, 2026-12-03); open, a ring circles it. The dot is the chosen color's seed, not the theme's primary: a style
// such as Expressive moves the primary to another hue, and the button still shows the color picked (the owner,
// 2026-12-20). The head script marks the color on the root (data-theme-color), so the dot is right at first paint.
const colorDot = (open: boolean) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="${open ? 7 : 9}" style="fill: var(--site-color-seed, ${THEME_COLORS[0]!.seed})"/>${open ? '<circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/>' : ''}</svg>`;
const colorSeeds = `<style>${THEME_COLORS.map(c => `:root[data-theme-color="${c.id}"]{--site-color-seed:${c.seed}}`).join('')}</style>`;
const colorButton = colorSeeds + renderElement('m-icon-button', { id: 'color-picker', 'aria-label': 'Color', 'aria-haspopup': 'menu', 'aria-expanded': 'false', icon: colorDot(false) }, '', renderStyles);
const themeButton = renderElement('m-icon-button', { id: 'theme-picker', 'aria-label': 'Style and contrast', 'aria-haspopup': 'menu', 'aria-expanded': 'false', icon: readFileSync(resolve(import.meta.dir, 'icons/tune.svg'), 'utf8') }, '', renderStyles);
const checkIcon = readFileSync(resolve(import.meta.dir, 'icons/check.svg'), 'utf8').trim().replaceAll('"', '&quot;');
const swatch = (seed: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="${seed}"/></svg>`.replaceAll('"', '&quot;');
const railAttr = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const colorItems = (colors: readonly typeof THEME_COLORS[number][]) => colors.map(c => `<m-menu-item value="color:${c.id}" icon="${swatch(c.seed)}">${c.label}</m-menu-item>`).join('');
const colorMenu = `<template id="color-menu-template" data-filled="${railAttr(colorDot(true)).replaceAll('>', '&gt;')}"><m-menu anchor="color-picker" position="bottom-end" dense aria-label="Color" max-height="min(80dvh, 640px)">${colorItems(THEME_COLORS.filter(c => !isMoreColor(c)))}<m-menu-item divider></m-menu-item><m-menu-item value="group-more">More colors${colorItems(THEME_COLORS.filter(isMoreColor))}</m-menu-item></m-menu></template>`;
// The Color and the Style and contrast menus are the compact ones from 600px (the owner, 2026-12-03 and -04; theme-menu.ts): material's `dense`, deprecated
// since 3.10 and removed in 4.0, as menus are outside its density scale.
const themeMenu = `<template id="theme-menu-template" data-filled="${railAttr(readFileSync(resolve(import.meta.dir, 'icons/tune-fill.svg'), 'utf8')).replaceAll('>', '&gt;')}" data-check="${checkIcon}"><m-menu anchor="theme-picker" position="bottom-end" dense aria-label="Style and contrast" max-height="min(80dvh, 640px)">
${THEME_STYLES.map(style => `<m-menu-item value="style:${style.id}">${style.label}</m-menu-item>`).join('')}
<m-menu-item divider></m-menu-item>
<m-menu-item value="group-contrast" supporting-text="Standard">Contrast${THEME_CONTRASTS.map(c => `<m-menu-item value="contrast:${c}">${c[0]!.toUpperCase()+c.slice(1)}</m-menu-item>`).join('')}</m-menu-item>
<m-menu-item value="group-direction" supporting-text="Left to right">Direction<m-menu-item value="direction:ltr">Left to right</m-menu-item><m-menu-item value="direction:rtl">Right to left</m-menu-item></m-menu-item>
</m-menu></template>`;
// The mode button, material's icon button too: both Material Symbols in its icon slot,
// each shown by a root variable the mode sets (shell.css), so it is right at first
// paint. It shows where a click goes: the moon in light mode, the sun in dark; site.ts keeps its label ("Switch site to … mode") in step.
const modeIcon = (name: 'dark_mode' | 'light_mode', mode: 'dark' | 'light') =>
  readFileSync(resolve(import.meta.dir, `icons/${name}.svg`), 'utf8').trim().replace('<svg ', `<svg style="display: var(--site-mode-icon-${mode})" `);
const modeButton = renderElement('m-icon-button', { id: 'theme-toggle', 'aria-label': 'Switch site mode', icon: modeIcon('dark_mode', 'light') + modeIcon('light_mode', 'dark') }, '', renderStyles);
// The search trigger, material's button. Until its definition loads on a page, the rendered inner
// button is the control, so it carries the popup semantics; search.ts restores them after an upgrade.
const searchKeys = '<span class="header__search-kbd" aria-hidden="true"><kbd>⌘</kbd><kbd>K</kbd></span>';
const searchButton = renderElement('m-button', { id: 'search-trigger', class: 'header__search', variant: 'tonal', 'aria-label': 'Search (⌘K)', icon: readFileSync(resolve(import.meta.dir, 'icons/search.svg'), 'utf8').trim() }, `<span class="header__search-label">Search</span>${searchKeys}`, renderStyles)
  .replace('<button part="button"', '<button aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K" part="button"');
// The site header, material's app bar. The logo is a link in the leading slot, so the bar's empty
// headline is not a heading: each page keeps its own single h1 (site.ts repeats this after an upgrade).
// Home's icon on the rail and in the menus, M3's gem: outlined, filled when selected; the header's logo is
// the filled one (the owner, 2026-12-01).
const HOME_ICON = 'gem';
const headerLogo = `<a slot="leading" class="header__logo" href="/" aria-label="material, home"><span class="header__mark" aria-hidden="true">${icon(HOME_ICON)}</span>material</a>`;
const headerScopeScript = '<script>(s => { const r = document.documentElement; s.dataset.theme = r.dataset.siteTheme || \'baseline\'; s.dataset.themeMode = r.dataset.themeMode;s.dataset.themeContrast = r.dataset.themeContrast; })(document.currentScript.parentElement);</script>';
// A phone has no rail: this opens the section's list in the modal drawer (site-navigation.ts).
const sectionMenuButton = renderElement('m-icon-button', { id: 'site-section-open', 'aria-label': 'Open section navigation', icon: readFileSync(resolve(import.meta.dir, 'icons/menu.svg'), 'utf8').trim() }, '', renderStyles)
  .replace('<button ', '<button aria-haspopup="dialog" aria-expanded="false" aria-controls="site-nav-dialog" ');
const appBar = renderElement('m-top-app-bar', { class: 'header', 'no-scroll': true, 'aria-label': 'Site header' }, `${headerLogo}<div slot="trailing" class="header__actions ${HEADER_SCOPE}">HEADER_ACTIONS</div>`, renderStyles)
  .replace('<h1 part="headline"', '<h1 role="presentation" part="headline"')
  // renderElement refuses light-DOM children that already hold a shadow root, so the button goes in after.
  .replace('HEADER_ACTIONS', () => headerScopeScript + searchButton)
  .replace('<a slot="leading"', () => `<div slot="leading" class="header__menu ${HEADER_SCOPE}">${headerScopeScript}${sectionMenuButton}</div><a slot="leading"`);
const headerStylesheets = linkedStylesheets(appBar + colorButton + themeButton + modeButton);
// Lazy chunks import their entry back by its plain name (`./preview.js`). The HTML
// loads the hashed name, so the import map sends the plain name to that same file,
// or the entry would run twice. Site pages retain this map across navigations.
const importMap = (body: string) => {
  // A persistent document can later visit any site page. Map all site entry URLs
  // up front so lazy chunks never evaluate a plain and hashed entry twice.
  const entries = body.includes('data-navigation-shell="site-v1"')
    ? Object.keys(assetManifest).filter(path => /^\/dist\/[^/]+\.js$/.test(path))
    : [...new Set([...body.matchAll(/src="(\/dist\/[^"/?#]+\.js)"/g)].map(match => match[1]!))];
  const imports = Object.fromEntries(entries.filter(entry => assetManifest[entry]).map(entry => [entry, assetManifest[entry]!]));
  return Object.keys(imports).length ? `<script type="importmap">${JSON.stringify({ imports })}</script>` : '';
};
const versionAssets = (body: string) => {
  const mapped = importMap(body);
  const rewritten = body.replace(/((?:src|href|data-styles)=")(\/[^"?#]+)(")/g, (full, open, path, close) => {
    const hashed = assetManifest[path];
    return hashed ? `${open}${hashed}${close}` : full;
  });
  return mapped ? rewritten.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n  ${mapped}`) : rewritten;
};
// Set only by scripts/dev.ts: reloads the page after a successful rebuild. Never set in production.
const liveReloadPort = process.env.MD3_LIVE_RELOAD_PORT;
const liveReloadScript = liveReloadPort
  ? `<script>if(window===top&&!window.__md3LiveReload){window.__md3LiveReload=new EventSource('http://127.0.0.1:${liveReloadPort}/');window.__md3LiveReload.onmessage=()=>location.reload()}</script>`
  : '';
const withLiveReload = (body: string) => liveReloadScript ? body.replace('</head>', `${liveReloadScript}</head>`) : body;
// Error pages (400+) are never cached: a cache in front of the origin must not
// keep serving "not found" for a page a deploy has since added. Redirects and
// 200 pages keep the short cache.
const hinted = (body: string, status: number, headers: Record<string, string>) => {
  const link = preloadLinkHeader(body);
  if (link) headers.Link = link;
  return new Response(body, { status, headers });
};
const html = (body: string, status = 200) => hinted(versionAssets(withLiveReload(rewriteLocalPhotos(externalLinksInNewTab(shareFrameworkLogos(drawPatterns(body)))))), status, { ...commonHeaders, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': status >= 400 ? 'no-store' : SHORT_CACHE });
// Previews are pages inside pages: never a search result of their own.
const internalHtml = (body: string) => hinted(versionAssets(rewriteLocalPhotos(externalLinksInNewTab(shareFrameworkLogos(body)))), 200, { ...commonHeaders, 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'Cache-Control': SHORT_CACHE });
// The scaffold is a Core guide (the owner, 2026-12-22): Core lists it, not Components (the owner, 2026-12-26).
const playgroundDirectory = componentDirectory(componentSlugs.filter(slug => !isHiddenComponent(slug)).map(slug => ({
  slug, name: components[slug].name, href: `/components/${slug}/`,
})));
// Only the listed add-ons: the overview, its drawer and its pager (src/shared/visibility.ts).
const addonEntries = addonSlugs.filter(isListedAddon).map(slug => ({ slug, name: addons[slug].name, href: playgroundHref(slug) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));
// The overview also shows the listed add-ons not built yet, as cards without a link; the drawer and the pager do not.
// The drawer and the pager also list the device stage where it is shown (visibility.ts): it has no overview card.
const addonDrawerEntries = [...addonEntries, ...(deviceStagePublic ? [{ slug: DEVICE_STAGE_SLUG, name: DEVICE_STAGE.name, href: `/addons/${DEVICE_STAGE_SLUG}/` }] : [])]
  .sort((a, b) => a.name.localeCompare(b.name, 'en'));
const addonDirectory = { entries: addonEntries, sections: [{ id: 'addons', name: 'Add-ons', items: [...addonEntries, ...upcomingAddons.map(addon => ({ ...addon, href: '', upcoming: true }))]
  .sort((a, b) => a.name.localeCompare(b.name, 'en')) }] };
function page(path: string, title: string, description: string, template: string, data: Record<string, unknown> = {}, status = 200) {
  const preview = previewContext.getStore() ?? null;
  const isStylesDoc = isStylesGuide(path);
  const isCore = path.startsWith('/core/');
  const isStart = path.startsWith(GET_STARTED_HREF);
  const isStyles = path.startsWith('/styles/');
  const isHome = path === '/';
  const isCatalog = template === 'catalog';
  const isComponentDetail = template === 'component' || template === 'component-tab';
  // The scaffold's component page is a Core page: Core's drawer, not the component list.
  const isComponents = (isCatalog || isComponentDetail) && !isCore;
  const isAddons = path.startsWith('/addons/');
  const directory = isAddons ? addonDirectory : playgroundDirectory;
  const sidebar = isStart ? startDrawer : isCore ? coreDrawer : isStyles ? (isHiddenPath(path) ? reviewDrawer : stylesDrawer) : [];
  const isBlogList = blogPublic && path === '/blog/';
  const guide = frameworkGuides.find(item => frameworkGuideHref(item) === path);
  const guideSlug = guideAt(path);
  const pager = status !== 200 ? ''
    : isComponents ? pagerHtml(isAddons ? addonsOrder : componentsOrder, path, true)
    // Get started leads on as the rail does: back to Home, on to Core, so its pages never show one link twice (the owner, 2026-12-22).
    : isStart ? pagerHtml([{ name: 'Home', href: '/' }, ...startReadingOrder, coreOverview], path)
    // Every Styles page, sub-pages and review pages included, as the components (the owner, 2026-12-19).
    // A page off the menu (Color, Workbench, Colour Lab) reads among its review siblings.
    : isStyles ? (isHiddenPath(path) ? '' : pagerHtml(readingOrder, path, true)) || pagerHtml(reviewReadingOrder, path, true)
    // Home leads on as the rail does: back to Blog, its last destination, on to Get started (the owner, 2026-12-22).
    : isHome ? pagerHtml([{ name: 'Blog', href: '/blog/' }, { name: 'Home', href: '/' }, { name: 'Get started', href: GET_STARTED_HREF }], path)
    // The blog and its posts read in a loop, the latest post first (the owner, 2026-12-22).
    : isBlogList || blogPostAt(path) ? pagerHtml([{ name: 'Blog', href: '/blog/' }, ...blogPosts.map(post => ({ name: post.title, href: blogHref(post) }))], path, true)
    : sidebar.length ? pagerHtml(readingOrder, path, true) : '';
  const componentDrawer = isComponents
    ? isAddons
      ? renderSectionDrawer(path.replace(/(?:develop|accessibility|playground)\/$/, ''), 'Add-ons list', [{ name: 'Add-ons overview', href: '/addons/' }, ...addonDrawerEntries])
      // A component's Develop or Accessibility tab marks the component itself.
      : renderSectionDrawer(path.replace(/(?:develop|accessibility|specs)\/$/, ''), 'Component list', componentDrawerEntries(playgroundDirectory.entries))
    : '';
  const onThisPage = renderOnThisPage({ path, title: typeof data.title === 'string' ? data.title : title.replace(/ — material$/, ''), toc: data.toc as ContentsItem[] | undefined, tocs: data.tocs as { framework: string; items: ContentsItem[] }[] | undefined, component: isComponentDetail || path === designTokensPath });
  // Its header's place on the site, for the header set (header-sets.ts).
  const place: HeaderPlace = template === 'homepage' ? 'home' : template === 'blog-post' ? 'post' : template === 'catalog' ? 'catalog'
    : template === 'docs' ? 'overview' : data.heading && data.headline ? 'feature' : 'page';
  const content = eta.render(template, { ...data, headerArt: headerArt(path, place), preview, onThisPage, path, isStart, isCatalog, isAddons, icon, playgroundHref, linkable: (slug: string) => addonsPublic || !isAddon(slug), groups: isBlogList ? blogGroups() : path === '/styles/' ? stylesGroups : path === frameworksPath ? [{ label: 'Framework guides', items: frameworkCards }] : coreOverviewGroups, components, componentDeprecations, playgroundDirectory: directory, componentDrawer, pager });
  const section = isStart ? 'Get started' : isCore ? 'Core' : isStyles ? 'Styles' : isAddons ? 'Add-ons' : blogPublic && isBlogPath(path) ? 'Blog' : isComponents ? 'Components' : '';
  // A component's tab in Core marks the component's row, as the component list does.
  const sectionDrawer = sidebar.length ? renderSectionDrawer(isComponentDetail ? path.replace(/(?:develop|accessibility)\/$/, '') : path, `${section} links`, sidebar) : '';
  // From 1600px the page's own section is docked beside the rail on arrival. It comes drawn, so it is there before any
  // script (the owner, 2026-12-17: the drawer showed late on reload); the CSS shows it only docked, and
  // site-navigation.ts takes it over. Its expand-all button gets the shell drawer's id.
  const railHref = primaryDestinations.find(item => item.label === section)?.href ?? '';
  const pageDrawer = componentDrawer || sectionDrawer;
  const railDrawer = pageDrawer && railSectionHrefs().has(railHref)
    ? `<div class="site-rail-drawer" data-section="${railHref}" data-arrival>${pageDrawer.replaceAll('site-drawer-expand-all', 'site-rail-drawer-expand-all')}</div>`
    : '';
  // One built sheet per page type, the same files that page used to link. See stylesheetBundles.
  const catalogStyles = isAddons ? 'addons-catalog' : 'catalog';
  const panelStyles = isAddons ? 'addon-panel' : 'material-panel';
  // A blog post shows live components and Overview playgrounds: the component tabs' sheets.
  const css: StylesheetBundle = (data.css as StylesheetBundle | undefined) ?? (template === 'blog-post' || isBlogList ? 'component-tab' : template === 'get-started' ? 'get-started' : template === 'docs' || isStylesDoc ? 'page' : isHome ? 'home' : isCatalog ? catalogStyles : isComponentDetail && data.panel ? panelStyles : template === 'component-tab' && data.specs ? 'specs-tab' : template === 'component-tab' ? (isAddons ? 'addon-tab' : 'component-tab') : template === 'styles-themes' ? 'themes' : template === 'styles-color-lab' ? 'colour-lab' : isStyles && /^\/styles\/patterns\/[^/]+\/[^/]+\/$/.test(path) ? 'patterns' : isStyles ? 'styles' : template === 'specs' ? 'specs' : 'page');
  const pageName = title.replace(/ — material$/, '');
  const jsonLd = status === 200 ? structuredData(path, pageName, description, section, data.article as ArticleDates | undefined).map(jsonForScript) : [];
  const current = requestUrl.getStore() ?? new URL(path, 'https://next.md3.io');
  // While the blog is hidden, its 404 page neither names its address nor leads to it on the other site.
  const hiddenBlog = !blogPublic && isBlogPath(path);
  const releaseToolbar = previewToolbar(hiddenBlog ? new URL('/', current).href : current.href, preview ? 'next' : 'latest');
  return html(eta.render('base', {
    address: hiddenBlog ? null : `https://md3.io${path}`,
    preview, stableRelease: preview ? undefined : ownRelease(), shareImage, blogFeedHref: blogPublic ? '/blog/feed.xml' : null,
    icon, docFigures: data.docFigures === true,
    skipTarget: isComponentDetail ? 'component-content' : 'content',
    // The page's Markdown twin, for AI tools (a guide, or a component's Develop or Accessibility tab).
    frameworkBoot: guide || path === frameworksPath ? frameworkNavigationBoot(guide) : '',
    markdown: path === GET_STARTED_HREF ? '/get-started.md' : guideSlug ? markdownHref(guideSlug) : /^\/components\/[a-z-]+\/(develop|accessibility)\/$/.test(path) ? `${path.slice(0, -1)}.md` : null,
    path, title: documentTitle(path, pageName), description, noindex: isHiddenPath(path), isHome, themes, noscriptThemeSheet, appBar, primaryRail: primaryRail(path === '/' ? '/' : primaryDestinations.find(item => item.label === section)?.href ?? ''), colorButton, colorMenu, themeButton, themeMenu, modeButton, headerScope: HEADER_SCOPE, releases: JSON.stringify(offeredReleases().map(({ id }) => id)), homeIcon: HOME_ICON, themeSheets, appearanceBoot: themeBootScript(), releaseToolbar, isCatalog, heroScene: isComponentDetail || isHome || template === 'blog-post' || isBlogList || !!data.deviceStage, catalogTokens, firstFit: (content.includes('data-playground') || content.includes('class="playground-group') ? FIRST_FIT : '') + (content.includes('data-clock') ? CLOCK : ''), panelStylesheets: [...new Set([...[...new Set([...headerStylesheets, ...linkedStylesheets(primaryRail('/'))])], ...linkedStylesheets(content), ...(data.panel ? linkedStylesheets(panelMarkup(data.panel as ReturnType<typeof materialPanel>)) : []), ...linkedStylesheets(releaseToolbar)])], section, sectionDrawer, primaryDestinations, railSections: railSections(), railDrawer, jsonLd, css, script: template === 'styles-themes' ? 'theme-app' : template === 'styles-color-lab' ? 'colour-lab' : template === 'specs' || data.specs === true ? 'specs' : undefined,
    // The pager takes the page's own content width: the overviews' inset body, or a component
    // page's side padding.
    roboto: (stylesheetBundles[css] as readonly string[]).includes('roboto'),
    // A post and home draw their own pager: in the post's text column, above home's footer (blog-post.eta, homepage.eta).
    content: template === 'document' || template === 'component-tab' || template === 'blog-post' || template === 'specs' || isHome || !pager ? content
      // Get started's pages and Themes too: the pager as wide as the footer (the owner, 2026-12-22).
      : template === 'catalog' || template === 'docs' || template === 'get-started' || template === 'styles-themes' ? `${content}<div class="pager-wrap pager-wrap--overview"><div class="page-hero-body">${pager}</div></div>`
      : `${content}<div class="page-wrap pager-wrap${isComponentDetail ? ' pager-wrap--component' : ''}">${pager}</div>`,
  }), status);
}
const styleDescription = (href: string) => stylePages.find(entry => entry.href === href)!.description;
// Off the menu for now (the owner, 2026-12-01); their addresses still answer.
const reviewPages = stylePages.filter(({ href }) => !['/styles/workbench/', '/styles/color/', '/styles/color-lab/'].includes(href));
const stylesItems: { name: string; href?: string; items?: { name: string; href: string }[] }[] = [{ name: 'Styles overview', href: '/styles/' }, ...stylesMenu, ...(stylesPublic ? reviewPages.map(({ name, href }) => ({ name, href })) : [])];
// The patterns join the drawer where Styles' review pages show: locally, for now (the owner, 2026-12-19).
// Shape opens onto its four pages, as the patterns open onto their groups.
const stylesDrawer = [...stylesItems.map(item => item.href === '/styles/shape/' ? shapeDrawer() : item), ...(stylesPublic ? patternsDrawer() : [])];
// A hidden page lists its siblings, for review; nothing public links to them.
const reviewDrawer = [{ name: 'Styles overview', href: '/styles/' }, ...stylesMenu, ...stylePages.map(({ name, href }) => href === '/styles/shape/' ? shapeDrawer() : { name, href })];
const stylesGroups = [...stylesGuideGroups, ...(stylesPublic ? [{ label: 'To review', items: reviewPages.map(({ name, href, description }) => ({ slug: href, name, href, summary: description })) }] : [])];
// Get started has an overview, then its guides in its drawer's order.
const startHref = GET_STARTED_HREF;
const startItems = guideGroups[0]!.items;
const startLines: Record<string, string> = {
  'why-material': 'M3 coverage, bundle sizes, browsers, frameworks and server rendering.',
  installation: 'Install the package, import the styles, render a component.',
};
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/**
 * A component's pages, as tabs under one header: the overview (the playground), its
 * developer documentation, and its accessibility notes, each its own page.
 */
type ComponentTab = 'overview' | 'playground' | 'develop' | 'specs' | 'accessibility';
const componentTabLabels: Record<ComponentTab, string> = { overview: 'Overview', playground: 'Playground', develop: 'Develop', specs: 'Specs', accessibility: 'Accessibility' };
const componentTabIcons: Record<ComponentTab, string> = { overview: 'explore', playground: 'play_circle', develop: 'article', specs: 'style', accessibility: 'accessibility_new' };
// An add-on's pages are a component's, under /addons/ (the owner, 2026-11-27).
// The scaffold's component page lives in Core, under Layout (the owner, 2026-12-22): same hero and tabs, new place.
const componentSection = (slug: string) => slug === 'scaffold' ? 'core/layout' : isAddon(slug) ? 'addons' : 'components';
const componentTabHref = (slug: string, tab: ComponentTab) => tab === 'overview' ? `/${componentSection(slug)}/${slug}/` : `/${componentSection(slug)}/${slug}/${tab}/`;
/**
 * The API reference tables (options, methods, events, properties, fields) stay tables (the owner, 2026-11-28:
 * a table reads at a glance, one row per name): marked as the API's, of their kind, for their column widths
 * (content.css). Other tables (keys, tokens) are left as they are.
 */
function apiTables(html: string): string {
  return html.replace(/<div class="md-table"><table>(\s*<thead>[\s\S]*?<\/thead>)/g, (table, head: string) => {
    const first = /<th[^>]*>([\s\S]*?)<\/th>/.exec(head)?.[1]?.replace(/<[^>]+>/g, '').trim() ?? '';
    if (!['Option', 'Method', 'Event', 'Property', 'Field'].includes(first)) return table;
    return `<div class="md-table md-table--api md-table--${first.toLowerCase()}"><table>${head}`;
  });
}

/**
 * On this page from a page's own headings (the owner, 2026-11-28: its subsections too, two levels): its sections
 * (h2), then under each its subsections (h3), each with its level for the list's indent.
 */
function headingsToc(html: string): { id: string; title: string; level: number }[] {
  return [...html.matchAll(/<h([23]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)].map(([, level, id, inner]) => ({
    id: id!, level: Number(level), title: inner!.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim(),
  }));
}

/** The developer documentation split at its Accessibility section: the Develop and Accessibility tabs. */
/**
 * A component's pages do not link to m3.material.io (the owner, 2026-11-25): a "See the M3 …
 * guidelines" sentence goes, and a citation inside the text keeps its words without the link.
 */
const withoutM3Links = (html: string) => html
  .replace(/\s*See\s+the\s+<a href="https:\/\/m3\.material\.io[^"]*">[^<]*<\/a>[^.<]*\./g, '')
  .replace(/<a href="https:\/\/m3\.material\.io[^"]*">([\s\S]*?)<\/a>/g, '$1');
function componentDocument(slug: string) {
  const rendered = renderDocument(slug);
  if (!rendered) return null;
  const document = { ...rendered, html: withoutM3Links(rendered.html) };
  // The tab's header carries the title: the document's own h1 goes.
  const html = document.html.replace(/<h1 id="[^"]*">[\s\S]*?<\/h1>\n?/, '');
  const start = html.indexOf('<h2 id="accessibility">');
  const end = start < 0 ? -1 : html.indexOf('<h2 ', start + 1);
  const accessibility = start < 0 ? '' : html.slice(start, end < 0 ? undefined : end);
  return {
    ...document,
    develop: apiTables(start < 0 ? html : html.slice(0, start) + (end < 0 ? '' : html.slice(end))),
    developToc: headingsToc(start < 0 ? html : html.slice(0, start) + (end < 0 ? '' : html.slice(end))),
    accessibility,
  };
}
/** A component's presentation: its document's opening paragraph. */
const componentIntro = (slug: string): string => componentDocument(slug)?.develop.match(/<p>[\s\S]*?<\/p>/)?.[0] ?? '';
const componentTabs = (slug: string): ComponentTab[] => ['overview', ...(playgroundPublic && slug !== 'scaffold' ? ['playground' as const] : []), 'develop', ...(componentSpecsPublic && specsComponent(slug) ? ['specs' as const] : []), ...(componentDocument(slug)?.accessibility ? ['accessibility' as const] : [])];
const resolveComponentSlug = (slug: string): string | null => {
  const singular = slug.replace(/s$/, '');
  const candidates = [slug, idOf(slug), idOf(`${slug}s`), idOf(singular), slug.replace(/es$/, ''), singular];
  for (const candidate of candidates) {
    if (isComponent(candidate) && !isAddon(candidate) && !isHiddenComponent(candidate)) return candidate;
  }
  return null;
};
const M3_TABS = new Set(['guidelines', 'specs', 'accessibility', 'overview', 'develop']);
const componentRedirect = (path: string): string | null => {
  if (path === '/components/web-components/') return docHref('web-components');
  const match = /^\/components\/([a-z-]+)\/(.*)$/.exec(path);
  if (!match) return null;
  const rawSlug = match[1]!;
  const target = resolveComponentSlug(rawSlug);
  if (!target) return null;
  const rest = match[2]!;
  const tab = rest.endsWith('/') ? rest.slice(0, -1) : '';
  if (target === rawSlug && !M3_TABS.has(tab)) return null;
  const destination = tab && tab !== 'overview' && componentTabs(target).includes(tab as ComponentTab)
    ? `/components/${target}/${tab}/`
    : `/components/${target}/`;
  return destination === path ? null : destination;
};
/** The header every tab of a component shares: the overview's hero, then the tab bar. */
/** The specs pages' header, as a component's (the owner, 2026-11-26): the hero, then a tab per page. Issues
 *  joins the tabs when its page exists. The seed keeps the header in place across a tab switch (client-navigation). */
type SpecsTab = 'overview' | 'matrix' | 'coverage';
const specsTabs: { id: SpecsTab; label: string; icon: string; href: string }[] = [
  { id: 'overview', label: 'Overview', icon: 'explore', href: designTokensPath },
  // The token reference: each token's value in every reference compared, M3 and Compose (the owner, 2026-12-23).
  { id: 'matrix', label: 'Reference', icon: 'table', href: `${designTokensPath}reference/` },
  { id: 'coverage', label: 'Coverage', icon: 'bar_chart', href: `${designTokensPath}coverage/` },
];
// A header's pattern, as its tile's attributes, in the set this request draws: the site's, or another one asked for
// with ?headers=<id> (header-sets.ts).
const headerArt = (path: string, place: HeaderPlace): string =>
  headerAttributes(headerPattern(headerSet(requestUrl.getStore()?.searchParams.get('headers')), path, place));
// A component page's stage, seeded by the component so each page draws its own. The Scaffold's is in the Core.
const componentArt = (slug: string): string =>
  headerArt(slug === 'scaffold' ? '/core/layout/scaffold/' : isAddon(slug) ? `/addons/${slug}/` : `/components/${slug}/`, 'stage');
function specsHeader(current: SpecsTab): string {
  const tabs = renderNavigationTabs('Design tokens pages', specsTabs.map(tab => ({ href: tab.href, label: tab.label, icon: icon(tab.icon), current: tab.id === current })));
  const heroText = isComposeShown()
    ? `How material follows ${escapeHtml(guidelinesFullName)} and ${escapeHtml(composeFullName)}, component by component and property by property.`
    : `How material follows ${escapeHtml(guidelinesFullName)}, component by component and token by token.`;
  return `<header class="page-hero component-hero specs-hero"><div class="page-hero__text"><h1>Design tokens</h1><p>${heroText}</p></div>`
    + `<div class="component-hero__visual"><div class="mtrl-pattern" aria-hidden="true" ${headerArt(designTokensPath, 'stage')} data-seed="specs"></div></div></header>`
    + tabs;
}

// Fit a non-playground hero scene to its tile at parse time (paired with the
// ResizeObserver fit in src/client/site/site-content.ts; both use SCENE_WIDTH from
// src/shared/hero-scene.ts) so its first paint already has its final scale.
const heroSceneFitScript = `<script>(s=>{const{width:w,height:h}=s.getBoundingClientRect();if(!w||!h)return;const b=Math.min(${SCENE_WIDTH},w),k=w/b;s.style.setProperty('--scene-width',\`\${b}px\`);s.style.setProperty('--scene-height',\`\${h/k}px\`);s.style.setProperty('--scene-scale',String(k));})(document.currentScript.parentElement);</script>`;

function componentHeader(slug: string, current: ComponentTab): string {
  const component = components[slug as keyof typeof components];
  const deprecation = componentDeprecations[slug as keyof typeof componentDeprecations];
  const note = deprecation ? `<p role="note"><strong>Deprecated.</strong> Use <a class="text-link" href="${escapeHtml(deprecation.href)}">${escapeHtml(deprecation.replacement)}</a> instead.</p>` : '';
  const hero = playgroundHero(slug);
  const tabs = renderNavigationTabs(`${component.name} pages`, componentTabs(slug).map(tab => ({ href: componentTabHref(slug, tab), label: componentTabLabels[tab], icon: icon(componentTabIcons[tab]), current: tab === current })));
  const fallbackHero = catalogVisuals[slug as keyof typeof catalogVisuals];
  return `<header class="page-hero component-hero"><div class="page-hero__text"><h1>${escapeHtml(component.name)}</h1><p>${escapeHtml(component.description)}</p></div>`
    // The art is a stage: the generated waves, and over them the component's live scene from
    // its overview card (a demo app bar's headline is not a heading of this page).
    + `<div class="component-hero__visual"><div class="mtrl-pattern" aria-hidden="true"${componentArt(slug)} data-seed="${escapeHtml(slug)}"></div><h2 class="sr-only">Preview</h2>`
    // A page whose JSON declares a hero shows it as a playground (data/overview/<slug>.json).
    + `<div class="component-hero__scene${hero ? ' component-hero__scene--playground' : ''}">${hero ?? (slug === 'scroll-fields' ? serverRender(fallbackHero) : fallbackHero).replaceAll('<h1 part="headline"', '<h1 part="headline" role="presentation"')}</div>${hero ? '' : heroSceneFitScript}`
    + '</div></header>'
    + tabs;
}

/**
 * The device stage's pages (src/server/device-stage.ts), an add-on's three tabs: its Overview, the stages; Develop and
 * Accessibility, its document (docs/lab/device-stage.md, outside the published documents until it is in
 * material-addons), split at its Accessibility section as a component's is.
 */
type DeviceStageTab = 'overview' | 'develop' | 'accessibility';
const DEVICE_STAGE_TABS: DeviceStageTab[] = ['overview', 'develop', 'accessibility'];
const deviceStageTabHref = (tab: DeviceStageTab) => `/addons/${DEVICE_STAGE_SLUG}/${tab === 'overview' ? '' : `${tab}/`}`;
function deviceStageHeader(current: DeviceStageTab): string {
  const tabs = renderNavigationTabs(`${DEVICE_STAGE.name} pages`, DEVICE_STAGE_TABS.map(tab => ({ href: deviceStageTabHref(tab), label: componentTabLabels[tab], icon: icon(componentTabIcons[tab]), current: tab === current })));
  return `<header class="page-hero component-hero"><div class="page-hero__text"><h1>${DEVICE_STAGE.name}</h1><p>${escapeHtml(DEVICE_STAGE.description)}</p></div>`
    // Over the art, the add-on itself, live, as a component's header shows its own: a still stage.
    + `<div class="component-hero__visual"><div class="mtrl-pattern" aria-hidden="true"${headerArt(`/addons/${DEVICE_STAGE_SLUG}/`, 'stage')} data-seed="${DEVICE_STAGE_SLUG}"></div>`
    + `<h2 class="sr-only">Preview</h2><div class="component-hero__scene component-hero__scene--stage">${deviceStageHero()}</div></div></header>`
    + tabs;
}
function deviceStageDocument() {
  const source = readFileSync(resolve(root, 'docs/lab/device-stage.md'), 'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  // The tab's header carries the title: the document's own h1 goes.
  const html = renderMarkdown(source).html.replace(/<h1 id="[^"]*">[\s\S]*?<\/h1>\n?/, '');
  const start = html.indexOf('<h2 id="accessibility">');
  const end = start < 0 ? -1 : html.indexOf('<h2 ', start + 1);
  const develop = start < 0 ? html : html.slice(0, start) + (end < 0 ? '' : html.slice(end));
  return {
    intro: html.match(/<p>[\s\S]*?<\/p>/)?.[0] ?? '',
    develop: apiTables(develop), developToc: headingsToc(develop),
    accessibility: start < 0 ? '' : html.slice(start, end < 0 ? undefined : end),
  };
}

/** The previous and next links for a page, from the sidebar's items in order. */
type PagerItem = { name: string; href: string; section?: string };
function pagerHtml(items: PagerItem[], path: string, cycle = false): string {
  const index = items.findIndex(item => item.href === path);
  if (index < 0) return '';
  // A cycle wraps: the last page leads back to the first.
  const at = (i: number) => cycle ? items[(i + items.length) % items.length] : items[i];
  const [current, prev, next] = [items[index]!, at(index - 1), at(index + 1)];
  if (!prev && !next) return '';
  // Crossing into another section names it: "Styles: Overview".
  const title = (item: PagerItem) => item.section && item.section !== current.section ? `${item.section}: ${item.name}` : item.name;
  const link = (item: PagerItem, rel: 'prev' | 'next') =>
    `<a href="${escapeHtml(item.href)}" rel="${rel}" class="navigation-tabs__tab page-nav__link page-nav__link--${rel}"><span class="navigation-tabs__indicator" aria-hidden="true"></span><span class="page-nav__label">${rel === 'prev' ? `${icon('arrow_back')} Previous` : `Next ${icon('arrow_forward')}`}</span><span class="page-nav__title">${escapeHtml(title(item))}</span></a>`;
  return `<nav class="page-nav" aria-label="Previous and next">${prev ? link(prev, 'prev') : '<span></span>'}${next ? link(next, 'next') : ''}</nav>`;
}
// A document's framework chips row sits directly under its title and
// description: after the first paragraph that follows the h1.
const withFrameworkChips = (document: ReturnType<typeof renderDocument>) => {
  if (!document?.frameworks) return document;
  const row = frameworkChipsRow(() => true, 'docs-frameworks');
  const at = document.html.indexOf('</p>');
  return { ...document, html: at < 0 ? row + document.html : document.html.slice(0, at + 4) + '\n' + row + document.html.slice(at + 4) };
};
// M3's names and order (the owner, 2026-12-01: "the same naming and structures").
const primaryDestinations: { label: string; href: string; icon: string; selectedIcon?: string }[] = [
  { label: 'Get started', href: startHref, icon: 'apps' },
  // Core replaces Develop (the owner, 2026-12-22): the library's own systems; a cube, Material Symbols' deployed_code.
  { label: 'Core', href: '/core/', icon: 'deployed_code' },
  // Filled when selected, as Components (the owner, 2026-12-11).
  { label: 'Styles', href: '/styles/', icon: 'palette', selectedIcon: 'palette-fill' },
  { label: 'Components', href: '/components/', icon: 'add_circle', selectedIcon: 'add_circle-fill' },
  ...(addonsPublic ? [{ label: 'Add-ons', href: '/addons/', icon: 'add' }] : []),
  // The owner, 2026-12-19: a Blog, last; not on md3.io yet (visibility.ts).
  // m3.material.io's rail icon for its Blog (the Material Symbol `pages`, read from its script on 2026-12-19).
  ...(blogPublic ? [{ label: 'Blog', href: '/blog/', icon: 'pages', selectedIcon: 'pages-fill' }] : []),
];
// The site's rail is material's navigation rail. The header slot holds search, which the
// page moves in from the phone's bar, and the button that opens the modal drawer on a tablet.
const railMoveSearch = "<script>if (matchMedia('(width >= 600px)').matches) document.currentScript.parentElement.append(document.querySelector('#search-trigger'));</script>";
const railCache = new Map<string, string>();
const primaryRail = (current: string): string => {
  let markup = railCache.get(current);
  if (!markup) {
    // Home is a Material shape, in the rail's own color (the owner, 2026-11-30).
    // Home keeps its outline when selected (the owner, 2026-12-11); the header's mark stays filled.
    const items = [{ label: 'Home', href: '/', icon: HOME_ICON }, ...primaryDestinations]
      .map(item => `<m-navigation-rail-item value="${item.href}" href="${item.href}" icon="${railAttr(icon(item.icon))}"${'selectedIcon' in item && item.selectedIcon ? ` selected-icon="${railAttr(icon(item.selectedIcon))}"` : ''}>${item.label}</m-navigation-rail-item>`).join('');
    const opener = `<button type="button" class="site-icon-button site-nav-button" id="site-nav-open" aria-label="Expand navigation" aria-haspopup="dialog" aria-expanded="false" aria-controls="site-nav-dialog" hidden>${icon('menu')}</button>`;
    markup = renderElement('m-navigation-rail', { ...(current ? { value: current } : {}), 'no-toggle': true, 'aria-label': 'Primary navigation' }, `<div slot="header" class="site-rail-top ${HEADER_SCOPE}">RAIL_HEADER</div>${items}`, renderStyles)
      .replace('RAIL_HEADER', () => headerScopeScript + opener + railMoveSearch);
    railCache.set(current, markup);
  }
  return markup;
};
/** Each rail destination's drawer rows, in the page, so resting on the rail fills the drawer at once. */
let railSectionsJson = '';
function railSections(): string {
  if (railSectionsJson) return railSectionsJson;
  const sections: Record<string, { label: string; rows: string }> = {
    '/components/': { label: 'Component list', rows: drawerItems(componentDrawerEntries(playgroundDirectory.entries)) },
    '/styles/': { label: 'Styles links', rows: drawerItems(stylesDrawer) },
    '/get-started/': { label: 'Get started links', rows: drawerItems(startDrawer) },
    '/core/': { label: 'Core links', rows: drawerItems(coreDrawer) },
  };
  if (addonsPublic) sections['/addons/'] = { label: 'Add-ons list', rows: drawerItems([{ name: 'Add-ons overview', href: '/addons/' }, ...addonDrawerEntries]) };
  // Safe inside a script element: no "</script" can survive the escape.
  return railSectionsJson = JSON.stringify(sections).replaceAll('<', '\\u003c');
}
let railHrefs: Set<string> | undefined;
const railSectionHrefs = (): Set<string> => railHrefs ??= new Set(Object.keys(JSON.parse(railSections()) as Record<string, unknown>));
/** The components overview, then every component in the drawer's order: a loop. */
const componentsOrder: PagerItem[] = [{ name: 'Components overview', href: '/components/' }, ...playgroundDirectory.entries.flatMap(entry => 'items' in entry ? entry.items : [entry])
  // The scaffold reads in Core, where its address is.
  .filter(({ href }) => href.startsWith('/components/'))
  // Each component's tabs in turn: "Button: Develop".
  .flatMap(({ name, slug }) => componentTabs(slug).map(tab => ({ name: tab === 'overview' ? name : `${name}: ${componentTabLabels[tab]}`, href: componentTabHref(slug, tab) })))]
  .map(({ name, href }) => ({ name, href, section: 'Components' }));
/** The add-ons overview, then every add-on's tabs: a loop of its own. */
const addonsOrder: PagerItem[] = [{ name: 'Add-ons overview', href: '/addons/' }, ...addonDrawerEntries
  .flatMap(({ name, slug }) => slug === DEVICE_STAGE_SLUG
    ? DEVICE_STAGE_TABS.map(tab => ({ name: tab === 'overview' ? name : `${name}: ${componentTabLabels[tab]}`, href: deviceStageTabHref(tab) }))
    : componentTabs(slug).map(tab => ({ name: tab === 'overview' ? name : `${name}: ${componentTabLabels[tab]}`, href: componentTabHref(slug, tab) })))]
  .map(({ name, href }) => ({ name, href, section: 'Add-ons' }));
const startReadingOrder: PagerItem[] = [{ name: 'Get started', href: GET_STARTED_HREF, section: 'Get started' }, ...startItems.map(item => ({ ...item, section: 'Get started' }))];
// Styles reads in its drawer's order: an entry, then the pages under it (Shape's four, each pattern group's kinds).
// A group without a page of its own reads as its pages; one with a page (Stylesheets) reads as the page, then its pages.
const stylesOrder = (entries: { name: string; href?: string; items?: { name: string; href: string }[] }[]): PagerItem[] => entries
  .flatMap(entry => entry.href === '/styles/patterns/' ? patternsOrder() : [...entry.href ? [{ name: entry.name, href: entry.href }] : [], ...(entry.items ?? []).map(item => ({ name: entry.href ? `${entry.name}: ${item.name}` : item.name, href: item.href }))])
  .map(item => ({ ...item, section: 'Styles' }));
const readingOrder: PagerItem[] = [
  ...coreOrder.map(item => ({ ...item, section: 'Core' })),
  ...stylesOrder(stylesDrawer),
];
// A hidden page reads among its review siblings, as its drawer lists them.
const reviewReadingOrder: PagerItem[] = stylesOrder(reviewDrawer);

// material's light-DOM stylesheets for a set of components, dependencies first: each
// dist/material/styles/<name>.js imports the stylesheets its component needs.
// material-addons' components are not material's: their styles are that package's own.
const ADDONS_COMPONENTS = new Set<string>(addonSlugs);
function styleClosure(names: string[]): string[] {
  const order: string[] = [];
  const visit = (slug: string) => {
    // Site slugs can lead a library rename; CSS still uses the installed module name.
    const name = slug === 'app-bar' ? 'top-app-bar' : slug === 'navigation-drawer' ? 'drawer' : slug;
    if (order.includes(name) || ADDONS_COMPONENTS.has(name)) return;
    const module = resolve(root, 'dist/material/styles', `${name}.js`);
    const source = existsSync(module) ? readFileSync(module, 'utf8') : '';
    for (const [, dependency] of source.matchAll(/import "\.\/([a-z-]+)\.js"/g)) if (dependency !== name) visit(dependency!);
    order.push(name);
  };
  names.forEach(visit);
  return order;
}

/** A playground's frame: its component's styles, and those material's own modules bring with them. */
const previewStyles = (component: { styles: readonly string[]; previewStyles?: readonly string[] }): string[] =>
  styleClosure([...component.styles, ...(component.previewStyles ?? [])]);

const mime: Record<string, string> = { '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.avif': 'image/avif', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
/** The data the examples import (src/server/from-data.ts), for the reader to download: the only JSON served as a file. */
const isExampleData = (path: string) => /^\/assets\/playground\/[\w-]+\.json$/.test(path);
/** The files browsers and link previews ask for at the root, from public/. scripts/brand-images.ts draws the icons. The share image is the adopted card, committed as is. */
const rootFiles = new Set(['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png', '/og-image.png']);
/** First 8 hex digits of public/og-image.png, read once at startup. The meta URL carries it as ?v=. */
const shareImage = `https://md3.io/og-image.png?v=${createHash('sha256').update(readFileSync(resolve(root, 'public/og-image.png'))).digest('hex').slice(0, 8)}`;
const text = (body: string | null, type: string) => new Response(body, { headers: { ...commonHeaders, 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'public, max-age=3600' } });
async function routeRequest(request: Request, preview: boolean): Promise<Response> {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  const url = new URL(request.url);
  let path: string;
  try { path = decodeURIComponent(url.pathname); } catch { return new Response('Bad request', { status: 400 }); }
  if (/(?:^|\/)\.[^/]/.test(path)) return new Response('Not found', { status: 404 });
  // Until 2027-01-03. Pages cached before this site's assets were content-hashed
  // (2026-10-03), and pages that still say /dist/mtrl/… from before the material
  // rename, request these stable names. They keep answering, with the short HTML
  // cache, so those pages still load. The current bytes are served: a `?v=` query
  // left over from the previous scheme does not select an old build.
  // After 2027-01-03, remove this alias and stop serving the unhashed names
  // (/dist/site.js, /dist/material/themes/*.css, /dist/css/*.css, /styles/*.css,
  // /assets/brand/mark.svg). Also delete hashed files left
  // in dist that asset-manifest.json no longer lists (scripts/write-asset-manifest.ts).
  const assetPath = path.replace(/^\/dist\/mtrl\//, '/dist/material/');
  const staticMatch = /^\/(styles|fonts|dist|assets)\/(.+)$/.exec(assetPath);
  // /styles/ is also the Styles section: only a path with an extension is a file, but a guide's Markdown twin.
  if (staticMatch && extname(path) && extname(path) !== '.md') {
    const base = resolve(root, staticMatch[1]!);
    const filePath = resolve(base, staticMatch[2]!);
    const type = isExampleData(path) ? 'application/json; charset=utf-8' : mime[extname(filePath)];
    if (!filePath.startsWith(base + sep) || !type) return new Response('Not found', { status: 404 });
    const file = Bun.file(filePath);
    if (!await file.exists()) return new Response('Not found', { status: 404 });
    // A content hash in the name (or a font, whose name is the file) is cached for a
    // year. Stable unhashed assets (brand mark alias, playground SVGs, unhashed material
    // styles) get one day. Remaining unhashed /dist/ and /styles/ aliases stay on short cache.
    const immutable = isImmutableAsset(path);
    const day = path === '/assets/brand/mark.svg'
      || (path.startsWith('/assets/playground/') && extname(filePath) === '.svg') || isExampleData(path)
      || (path.startsWith('/dist/material/styles/') && extname(filePath) === '.css');
    const short = path.startsWith('/dist/') || staticMatch[1] === 'styles';
    const cache = immutable ? IMMUTABLE_CACHE : day ? DAY_CACHE : short ? SHORT_CACHE : 'no-cache';
    // Hashed CSS already contains the bytes its name was hashed from. Stock purple
    // sheets also keep their published bytes at the stable URL.
    const body = request.method === 'HEAD' ? null : type === 'text/css' && !immutable && !isStockThemeSheet(assetPath) ? minifyCss(await file.text()) : file;
    return new Response(body, { headers: { ...commonHeaders, 'Content-Type': type, 'Cache-Control': cache } });
  }
  // The path is the pathname, so any query string still serves the file, including the share image's ?v= fingerprint.
  if (rootFiles.has(path)) {
    const file = Bun.file(resolve(root, 'public', path.slice(1)));
    if (!await file.exists()) return new Response('Not found', { status: 404 });
    // Not versioned by name, so a day's cache: a new icon reaches everyone by the next day.
    return new Response(request.method === 'HEAD' ? null : file, { headers: { ...commonHeaders, 'Content-Type': mime[extname(path)]!, 'Cache-Control': 'public, max-age=86400' } });
  }
  if (path === '/robots.txt') return text(request.method === 'HEAD' ? null : (preview ? 'User-agent: *\nDisallow: /\n' : robotsTxt()), 'text/plain');
  if (path === '/sitemap.xml' && preview) return new Response('Not found', { status: 404 });
  if (path === '/sitemap.xml') return text(request.method === 'HEAD' ? null : await sitemapXml(), 'application/xml');
  // The documentation as Markdown, for AI tools and crawlers (markdown-docs.ts).
  if (path === '/llms.txt') return text(request.method === 'HEAD' ? null : llmsTxt(), 'text/plain');
  if (path === '/llms-full.txt') return text(request.method === 'HEAD' ? null : llmsFullTxt(), 'text/plain');
  const guideMarkdown = path.endsWith('.md') ? guideAt(`${path.slice(0, -3)}/`) : undefined;
  if (guideMarkdown) return text(request.method === 'HEAD' ? null : documentMarkdown(guideMarkdown), 'text/markdown');
  const tabMarkdown = /^\/components\/([a-z-]+)\/(develop|accessibility)\.md$/.exec(path);
  if (tabMarkdown && isComponent(tabMarkdown[1]!) && !isAddon(tabMarkdown[1]!)) {
    const body = componentTabMarkdown(tabMarkdown[1]!, tabMarkdown[2] as 'develop' | 'accessibility');
    if (body) return text(request.method === 'HEAD' ? null : body, 'text/markdown');
  }
  // GET /api/playground-code/<slug>/<codeId>.<hash>.json — lazy-loaded highlighted code for Overview figures.
  // A known slug + codeId with a stale hash (edge-cached HTML during a deploy window) serves the current
  // payload with no-cache instead of 404; only matching hashes are immutable.
  const playgroundCodeMatch = /^\/api\/playground-code\/([a-z-]+)\/([a-z0-9-]+)\.([a-f0-9]{10})\.json$/.exec(path);
  if (playgroundCodeMatch) {
    const [, slug, codeId, hash] = playgroundCodeMatch;
    const entry = playgroundCodePayload(slug!, codeId!);
    if (!entry) return new Response('Not found', { status: 404, headers: { ...commonHeaders, 'X-Robots-Tag': 'noindex' } });
    const cache = process.env.MD3_LIVE_RELOAD_PORT || entry.hash !== hash ? 'no-cache' : IMMUTABLE_CACHE;
    return new Response(request.method === 'HEAD' ? null : entry.json, {
      headers: { ...commonHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache, 'X-Robots-Tag': 'noindex' },
    });
  }
  // The layout builder's figure and code, for the layout it asks with (src/server/builder.ts), where its page is shown.
  if (builderPublic && (path === LAYOUT_API || path === LAYOUT_CODE_API)) {
    const asked = url.searchParams.get('layout') ?? '';
    let layout: ReturnType<typeof readLayout> = null;
    if (asked.length <= LONGEST_LAYOUT) try { layout = readLayout(JSON.parse(asked)); } catch { /* Not a layout. */ }
    const headers = { ...commonHeaders, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
    if (!layout) return new Response('Not a layout', { status: 400, headers });
    const answer = path === LAYOUT_API ? layoutAnswer(layout) : layoutCodeAnswer(layout);
    return new Response(request.method === 'HEAD' ? null : answer, { headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
  }
  // GET /api/search?q=…&limit=… — the site search dialog's results.
  if (path === '/api/search' || path === '/api/search/') {
    const q = url.searchParams.get('q') ?? '';
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 10));
    const body = request.method === 'HEAD' ? null : JSON.stringify({ query: q, results: searchSite(q, limit) });
    return new Response(body, { headers: { ...commonHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex' } });
  }
  // Docs became Get started, Develop and Styles (the owner, 2026-12-01). The browser carries the
  // fragment, and a framework asked of the old Frameworks page is in the new address.
  // A retired add-on's pages, every tab, move to the Add-ons overview (src/shared/addons.ts).
  if (retiredAddons.has(/^\/addons\/([a-z-]+)\//.exec(path)?.[1] ?? '')) return new Response(null, { status: 301, headers: { ...commonHeaders, Location: '/addons/' } });
  // Develop's pages went to Core and Get started (the owner, 2026-12-22): every old address answers 301, once, query kept.
  // The old combined Frameworks page's ?framework= goes straight to that framework's guide.
  const formerFrameworks = movedGuide(path) === frameworksPath ? frameworkGuides.find(guide => guide.id === url.searchParams.get('framework')) : undefined;
  const moved = movedDoc(path, url.searchParams.get('framework')) ?? (formerFrameworks ? frameworkGuideHref(formerFrameworks) : movedGuide(path));
  if (moved) {
    const query = new URLSearchParams(url.search);
    if (moved === frameworksPath || frameworkGuides.some(guide => frameworkGuideHref(guide) === moved)) query.delete('framework');
    return new Response(null, { status: 301, headers: { ...commonHeaders, Location: moved + (query.size ? '?' + query : '') } });
  }
  // A hidden blog answers 404 at every address, so /blog does not redirect to its list.
  if (!path.endsWith('/') && !extname(path) && (blogPublic || !isBlogPath(path))) return new Response(null, { status: 308, headers: { Location: `${url.pathname}/${url.search}` } });
  const frameworkPage = frameworkGuides.find(guide => frameworkGuideHref(guide) === path);
  // The combined Frameworks page's address for one framework.
  const asked = path === frameworksPath ? frameworkGuides.find(guide => guide.id === url.searchParams.get('framework')) : undefined;
  if (asked) {
    const query = new URLSearchParams(url.search);
    query.delete('framework');
    return new Response(null, { status: 301, headers: { ...commonHeaders, Location: frameworkGuideHref(asked) + (query.size ? '?' + query : '') } });
  }
  let response: Response;
  const componentMatch = /^\/(components|addons|preview|core\/layout)\/([a-z-]+)\/$/.exec(path);
  // A component's Playground tab: the playground, on its own page.
  const playgroundMatch = /^\/(?:components|addons)\/([a-z-]+)\/playground\/$/.exec(path);
  // The section in the address must be the slug's own: /addons/button/ is not a page.
  const inSection = (slug: string) => path.startsWith(`/${componentSection(slug)}/`);
  const componentTabMatch = /^\/(?:components|addons|core\/layout)\/([a-z-]+)\/(develop|accessibility)\/$/.exec(path);
  const deviceStageTab = /^\/addons\/device-stage\/(?:(develop|accessibility)\/)?$/.exec(path);
  if (path === '/get-started.md') response = text(request.method === 'HEAD' ? null : getStartedMarkdown(), 'text/markdown');
  else if (path === GET_STARTED_HREF) response = page(path, 'Get started — material', 'Install material, choose your framework and theme the components. APIs, measured bundle sizes and implementation guides.', 'get-started', { html: getStartedHtml(homeInstall(), icon) });
  else if (path === '/') response = page(path, 'material — Material Design for the web', 'Material Design 3 components in TypeScript. Explore the components, make them your own, and bring them to any web project.', 'homepage', { install: heroInstall(), releaseSwitch: heroReleaseToolbar(), homeCode: homeCode(), frameworkLogos: Object.fromEntries(FRAMEWORKS.map(({ id }) => [id, frameworkLogo(id)])), expressiveCards: ['button-group', 'split-button', 'fab-menu', 'loading-indicator', 'toolbar', 'progress', 'carousel', 'datepicker'].map(slug => catalogCard(slug as Parameters<typeof catalogCard>[0], playgroundHref(slug), false)).concat(scrollTimePickerCard()), shaking: treeShaking(Object.fromEntries(componentSlugs.map(slug => [slug, components[slug].name])), [['Actions', ['button', 'fab']], ['Selection & input', ['checkbox', 'text-field']], ['Navigation', ['tabs', 'navigation-bar']], ['Containment', ['card', 'dialog']], ['Communication', ['snackbar', 'tooltip']]]) });
  else if (path === '/components/top-app-bar/' || path === '/preview/top-app-bar/') response = new Response(null, { status: 301, headers: { ...commonHeaders, Location: path.replace('top-app-bar', 'app-bar') + url.search } });
  else if (path === '/components/drawer/' || path === '/preview/drawer/') response = new Response(null, { status: 301, headers: { ...commonHeaders, Location: path.replace('/drawer/', '/navigation-drawer/') + url.search } });
  // Bottom app bar left the site for Toolbar; its published URLs keep working.
  else if (path === '/components/bottom-app-bar/' || path === '/preview/bottom-app-bar/') response = new Response(null, { status: 301, headers: { ...commonHeaders, Location: path.replace('bottom-app-bar', 'toolbar') + url.search } });
  else if (path === '/components/') response = page(path, 'Components — material', 'Material 3 Expressive components for the web, Material Design 3\'s latest: try each one live, then copy its code for React, Vue, Svelte, Solid or vanilla JS.', 'catalog', { catalogCard, catalogVisuals });
  // The add-ons overview is the components overview (the owner, 2026-11-27): cards with their tabs' actions.
  else if (path === '/addons/') response = page(path, 'Add-ons — material', 'Explore add-on components built on Material design tokens.', 'catalog', { catalogCard, catalogVisuals, upcomingCard });
  // A device stage's window (src/server/device-stage.ts): the content as an app of its own, at the device's size.
  else if (deviceStagePublic && /^\/frame\/[a-z0-9-]+\/$/.test(path) && frameContent(path.split('/')[2]!)) {
    const name = path.split('/')[2]!;
    response = internalHtml(eta.render('device-frame', { title: frameContent(name)!.title, themeSheets, appearanceBoot: themeBootScript(), body: frameBody(name, url.searchParams) }));
  }
  // The device stage, an add-on's three tabs on next and in development (src/shared/visibility.ts).
  else if (deviceStageTab && deviceStagePublic) {
    const tab = (deviceStageTab[1] ?? 'overview') as DeviceStageTab;
    const document = deviceStageDocument();
    // Every tab's header holds a stage: the stage's sheets, and the elements its screen draws (heroScene).
    const shared = { slug: DEVICE_STAGE_SLUG, componentHeader: deviceStageHeader(tab), title: DEVICE_STAGE.name, css: 'device-stage', deviceStage: true };
    if (tab === 'overview') {
      const overview = deviceStageOverview((name, params) => { const body = frameBody(name, params); return body && eta.render('device-frame', { title: frameContent(name)!.title, themeSheets, appearanceBoot: themeBootScript(), body }); });
      response = page(path, `${DEVICE_STAGE.name} — material`, DEVICE_STAGE.description, 'component-tab', {
        ...shared, frameworksRow: `<div class="component-intro component-intro--overview">${document.intro}</div>`, html: overview.html, toc: overview.toc,
      });
    } else response = page(path, `${DEVICE_STAGE.name}: ${componentTabLabels[tab]} — material`, tab === 'develop'
      ? `How to set up a device stage: its content, devices and models, the turn, cameras, and a real window.`
      : `How the device stage works with a keyboard, a pointer, touch and a screen reader.`, 'component-tab', {
      ...shared, frameworksRow: '', html: tab === 'develop' ? document.develop : document.accessibility,
      toc: tab === 'develop' ? document.developToc : headingsToc(document.accessibility).filter(({ level }) => level > 2).map(({ id, title }) => ({ id, title })),
    });
  }
  // The layout builder, Layout's last page on next and in development (src/shared/visibility.ts).
  else if (path === BUILDER_PATH && builderPublic) response = page(path, 'Builder — material', builderEntry.summary, 'document', {
    title: 'Builder', html: `<header class="builder-page__head"><h1>Builder</h1><p>${builderEntry.summary}</p></header>${builderPage().html}`, toc: [], playground: null, css: 'builder', deviceStage: true,
  });
  // The prototype's address (2026-12-24) went to the add-on's.
  else if (path === '/lab/device-stage/' && deviceStagePublic) response = new Response(null, { status: 301, headers: { ...commonHeaders, Location: deviceStageTabHref('overview') } });
  else if (path === '/preview/scroll-field/') {
    const slug = 'scroll-fields' as const;
    response = internalHtml(eta.render('preview', { themes, themeSheets, appearanceBoot: themeBootScript(), slug, component: components[slug], styles: previewStyles(components[slug]), addonStyles: [] }));
  }
  else if (componentMatch && isComponent(componentMatch[2]!) &&
    (componentMatch[1] === 'preview' || path === componentTabHref(componentMatch[2]!, 'overview'))
    || (playgroundMatch && isComponent(playgroundMatch[1]!) && inSection(playgroundMatch[1]!))) {
    const slug = (playgroundMatch?.[1] ?? componentMatch![2])! as keyof typeof components;
    const component = components[slug];
    const onPlayground = !!playgroundMatch;
    response = componentMatch?.[1] === 'preview'
      ? internalHtml(eta.render('preview', { themes, themeSheets, appearanceBoot: themeBootScript(), slug, component, styles: previewStyles(component), addonStyles: isAddon(slug) ? ['styles'] : [] }))
      // The Overview: one section per scenario, each live (component-overview.ts).
      : !onPlayground ? page(path, `${component.name} — material`, `The Material 3 Expressive ${component.name.toLowerCase()} for the web: each way to use this component, live, with the code for React, Vue, Svelte, Solid or vanilla JS. ${component.description}`, 'component-tab', {
        // The component's intro leads the Overview; the framework chips stay on the Playground.
        slug, componentHeader: componentHeader(slug, 'overview'), frameworksRow: `<div class="component-intro component-intro--overview">${componentIntro(slug)}</div>`,
        // By property where a component has its list (component-properties.ts), by scenario otherwise.
        ...(hasPropertyOverview(slug)
          ? propertyOverview(slug, { playground: componentTabHref(slug, 'playground'), develop: componentTabHref(slug, 'develop'), codeIcon: icon('code'), playIcon: icon('play_circle') }, component.name)
          : componentOverview(slug, { playground: componentTabHref(slug, 'playground'), develop: componentTabHref(slug, 'develop'), codeIcon: icon('code'), playIcon: icon('play_circle') })),
      })
      : page(path, `${component.name}: Playground — material`, `The Material 3 Expressive ${component.name.toLowerCase()} for the web, live: copy the code for React, Vue, Svelte, Solid or vanilla JS. ${component.description}`, 'component', { component, slug, componentHeader: componentHeader(slug, 'playground'), intro: componentIntro(slug), documentationHref: docHref(slug), icons: componentIcons, themes, element: elementMeta(slug), size: componentSize(slug), panel: materialPanel(component, slug, themes, !!elementMeta(slug), elementMeta(slug)?.adapters !== false) });
  }
  // The Showcase (formerly Examples) was removed (the owner, 2026-11-30); its addresses go to the components.
  else if (/^\/(showcase|examples)\/([a-z-]+\/)?(frame\/[a-z]+\/)?$/.test(path)) response = new Response(null, { status: 301, headers: { ...commonHeaders, Location: '/components/' } });
  else if (path === '/styles/') response = page(path, 'Styles — material', 'Theming and stylesheets of the material library: color roles, type, shapes, density and what each sheet holds.', 'docs', { docCard, stylesIndex: true });
  else if (path === '/styles/workbench/') response = page(path, 'Styles — material', styleDescription('/styles/workbench/'), 'styles-overview', { stylePages, comingStyles, themeBase });
  else if (path === '/styles/themes/') {
    const linked = url.searchParams.get('theme');
    response = page(path, 'Color system — material', styleDescription('/styles/themes/'), 'styles-themes', { themes: builtInThemes, roles: THEME_ROLES, selected: linked ? resolveTheme(linked).theme : 'baseline', mtrlVersion, themeBase });
  }
  else if (path === '/styles/color/') response = page(path, 'Color — material', styleDescription('/styles/color/'), 'styles-color', { themes, themeLabel, themeTokens, contrastThemeTokens, colorGroups, missingGroups, mtrlVersion, pairFor, contrastRatio, AA_TEXT, themeBase });
  else if (path === '/styles/color-lab/') response = page(path, 'Colour Lab — material', styleDescription('/styles/color-lab/'), 'styles-color-lab', { seeds: LAB_SEEDS, variants: LAB_VARIANTS, samples: LAB_SAMPLES, roleGroups: LAB_ROLE_GROUPS });
  else if (path === '/styles/typography/') response = page(path, 'Typography — material', styleDescription('/styles/typography/'), 'document', { title: 'Typography', heading: '<h1>Typography</h1>', lead: 'The Material 3 type scale: five roles in three sizes, as material ships them.', ...typographyPage(), playground: null });
  // Shape: an overview and a page per part, laid out as the patterns are (src/server/shape-page.ts).
  else if (path === '/styles/shape/') response = page(path, 'Shape — material', styleDescription('/styles/shape/'), 'document', { title: 'Shape', heading: '<h1>Shape</h1>', lead: 'Shape draws the eye, shows what changed and gives a product its character. Material 3 builds it from corner radii, 35 shapes, and shape morphing.', html: shapeOverview().html, playground: null });
  else if (/^\/styles\/shape\/[a-z-]+\/$/.test(path) && shapeSection(path.split('/')[3]!)) {
    const part = shapeSection(path.split('/')[3]!)!;
    response = page(path, `${part.title} — Shape — material`, part.summary, 'document', { title: part.title, heading: `<h1>${part.title}</h1>`, lead: part.summary, html: part.html, toc: part.toc, playground: null });
  }
  // The specs matrix (FLO-1607): hidden until the owner approves it (src/shared/visibility.ts).
  // Specs (FLO-1607), hidden until the owner approves it (src/shared/visibility.ts): the dedicated page
  // on the Components page's layout, and each component's matrix on the component pages' layout.
  // Conformance was renamed Specs (the owner, 2026-11-26): the old addresses answer 301 to the new ones.
  else if (path.startsWith('/conformance/') || /^\/components\/[a-z-]+\/conformance\/$/.test(path)) response = new Response(null, { status: 301, headers: { ...commonHeaders, Location: (path.startsWith('/conformance/') ? path.replace(/^\/conformance\//, designTokensPath).replace(/\/matrix\/$/, '/reference/') : path.replace(/\/conformance\//, '/specs/')) + url.search } });
  // Specs became Core's Design tokens (the owner, 2026-12-23): its old addresses answer 301, query kept.
  else if (/^\/specs\/(?:(matrix|coverage)\/)?$/.test(path)) response = new Response(null, { status: 301, headers: { ...commonHeaders, Location: path.replace(/^\/specs\//, designTokensPath).replace(/\/matrix\/$/, '/reference/') + url.search } });
  else if (path === designTokensPath) response = page(path, 'Design tokens — material', isComposeShown() ? 'How closely the material library follows the Material 3 guidelines and Compose Material 3, component by component.' : 'How closely the material library follows the Material 3 guidelines, component by component.', 'specs', (() => { const specs = specsIndex(playgroundDirectory.sections); return { specs, toc: specs.toc, header: specsHeader('overview') }; })());
  else if (path === `${designTokensPath}coverage/`) response = page(path, 'Design tokens coverage — material', isComposeShown() ? 'Every Compose Material 3 component token, and whether the material library\'s specs matrix measures it.' : 'How many of each component\'s Material 3 tokens the material library measures.', 'specs', { specs: specsCoverage(), header: specsHeader('coverage') });
  else if (path === `${designTokensPath}reference/`) response = page(path, 'Design tokens reference — material', isComposeShown() ? 'Compare Material Design 3 tokens and component specs across material and Compose Material 3, grouped by component.' : 'Every Material Design 3 token and its value in material, grouped by component.', 'specs', { specs: specsList(), header: specsHeader('matrix') });
  // The list's pages, for vlist's data plugin.
  // The specs API. ?version=<material version>, default the
  // latest vendored release; a version's answer never changes, so it is cached for good.
  else if (path === '/api/specs/coverage/') {
    const body = specsCoverageRows(url.searchParams);
    response = body ? Response.json(body, { headers: { 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex', 'Access-Control-Allow-Origin': '*' } })
      : Response.json({ error: 'No coverage file' }, { status: 404, headers: { 'X-Robots-Tag': 'noindex' } });
  }
  else if (/^\/api\/specs\/[a-z0-9-]+\/(tokens|components|stats)\/?$/.test(path)) {
    response = handleSpecsApi(path, url.searchParams) ?? new Response('Not found', { status: 404 });
  }
  else if (/^\/api\/specs(\/(versions|matrix|summary|rows))?\/?$/.test(path)) {
    const what = path.split('/')[3] || 'versions';
    const version = url.searchParams.get('version');
    const body = what === 'versions' ? { latest: specsVersions()[0] ?? null, versions: specsVersions() }
      : what === 'matrix' ? loadMatrix(version) : what === 'summary' ? specsSummary(version) : specsRows(url.searchParams);
    const cache = version && what !== 'versions' ? 'public, max-age=31536000, immutable' : 'public, max-age=300';
    response = body ? Response.json(body, { headers: { 'Cache-Control': cache, 'X-Robots-Tag': 'noindex', 'Access-Control-Allow-Origin': '*' } })
      : Response.json({ error: `No specs matrix for material ${version}`, versions: specsVersions() }, { status: 404, headers: { 'X-Robots-Tag': 'noindex' } });
  }
  // A component's matrix sits under the component (its section, drawer and header).
  else if (/^\/components\/[a-z-]+\/specs\/$/.test(path) && isComponent(path.split('/')[2]!) && specsComponent(path.split('/')[2]!)) {
    const slug = path.split('/')[2]!;
    const detail = specsComponent(slug)!;
    const name = componentName(slug);
    response = page(path, `${name}: specs — material`, isComposeShown() ? `${name}: how the material library follows the Material 3 guidelines and Compose Material 3, property by property.` : `${name}: how the material library follows the Material 3 guidelines, token by token.`, 'component-tab', {
      slug, componentHeader: componentHeader(slug, 'specs'), frameworksRow: '', html: detail.html, toc: detail.toc, specs: true,
    });
  }
  // The Blog (src/server/blog.ts): the list, each post, and the RSS feed.
  // The patterns (not only for headers, the owner, 2026-12-19): an overview, then a page per group (src/server/patterns.ts). Hidden with Styles.
  else if (path === '/styles/patterns/' && stylesPublic) response = page(path, 'Patterns — material', 'Patterns drawn from material\'s shapes and the theme\'s colours, by group.', 'document', { title: 'Patterns', heading: '<h1>Patterns</h1>', lead: `Patterns drawn from material's shapes and the theme's colours, for a page's header, a card's media or a background, in ${PATTERN_GROUPS.length} groups. Each tile is the same drawing on every visit; its code shows the markup that draws it, and an edit of the code redraws it.`, html: patternsOverview().html, playground: null });
  else if (/^\/styles\/patterns\/[a-z0-9]+\/$/.test(path) && stylesPublic && patternsGroup(path.split('/')[3]!)) {
    const group = patternsGroup(path.split('/')[3]!)!;
    response = page(path, `${group.title} — Patterns — material`, group.summary, 'document', { title: group.title, heading: `<h1>${group.title}</h1>`, lead: `${group.summary} Open a kind to change its colours and settings, and copy its markup.`, html: group.html, toc: group.toc, playground: null });
  }
  else if (/^\/styles\/patterns\/[a-z0-9]+\/[a-z0-9-]+\/$/.test(path) && stylesPublic && patternsSubgroup(path.split('/')[3]!, path.split('/')[4]!)) {
    const sub = patternsSubgroup(path.split('/')[3]!, path.split('/')[4]!)!;
    response = page(path, `${sub.title} — ${sub.group} — Patterns — material`, sub.summary, 'document', { title: sub.title, heading: `<h1>${sub.title}</h1>`, lead: `${sub.summary} One of the ${sub.group} patterns: change it with the controls at its top left, and copy its markup from its code.`, html: sub.html, playground: null });
  }
  else if (blogPublic && path === '/blog/') response = page(path, 'Blog — material', 'News about material, Material Design 3 for the web, and the notes of each release.', 'docs', { docCard, blogIndex: true, title: 'Blog', toc: blogGroups().map(group => ({ id: group.id, title: group.label })) });
  else if (blogPublic && path === '/blog/feed.xml') response = new Response(blogFeed(), { headers: { ...commonHeaders, 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  else if (blogPublic && blogPostAt(path)) {
    const post = blogPostAt(path)!;
    // A post's playgrounds are the components' own Overview sections (component-properties.ts).
    const rendered = renderPost(post, slug => hasPropertyOverview(slug) && slug in components
      ? propertyOverview(slug, { playground: componentTabHref(slug, 'playground'), develop: componentTabHref(slug, 'develop'), codeIcon: icon('code'), playIcon: icon('play_circle') }, components[slug as keyof typeof components].name).html
      : null);
    // Its art: its own scene (src/server/blog-art.ts), or the live component it is about, as the Components page draws it.
    // Or a playground of its component's (the owner, 2026-12-22): front matter `playground: <component> <name>`.
    const [playgroundSlug, playgroundName] = (post.playground ?? '').split(' ');
    const live = playgroundSlug && playgroundName ? postPlayground(playgroundSlug, playgroundName) : undefined;
    const own = blogArt(post.art);
    const heroArt = live ? `<div class="blog-hero__playground">${live}</div>` : own ? `<div class="catalog-visual catalog-visual--blog-art">${own}</div>` : post.hero && post.hero in catalogVisuals ? catalogVisuals[post.hero as keyof typeof catalogVisuals] : '';
    response = page(path, `${post.title} — material`, post.summary, 'blog-post', { html: rendered.html, toc: rendered.toc, title: post.title, post, dateLabel: formatShortDate(post.date), heroArt });
  }
  else if (path === '/privacy/') response = page(path, 'Privacy — material', 'How md3.io counts visits, what it keeps in your browser, and how to reach us.', 'privacy');
  else if (path === '/credits/') response = page(path, 'Credits — material', 'The design system, fonts and icons md3.io and the material library build on.', 'credits');
  else if (path === '/core/') response = page(path, 'Core — material', 'The material library\'s own systems: its accessibility, the architecture behind the factories and elements, the frameworks, and the layout: the scaffold, breakpoints, grids and spacing, right-to-left.', 'docs', { docCard, coreIndex: true });
  else if (path === '/components/textfield/' || path === '/preview/textfield/') response = new Response(null, { status: 301, headers: { ...commonHeaders, Location: `${path.replace('textfield', 'text-field')}${url.search}` } });
  else if (componentTabMatch && isComponent(componentTabMatch[1]!) && inSection(componentTabMatch[1]!) && componentTabs(componentTabMatch[1]!).includes(componentTabMatch[2] as ComponentTab)) {
    const slug = componentTabMatch[1]!;
    const tab = componentTabMatch[2] as 'develop' | 'accessibility';
    const document = componentDocument(slug)!;
    const component = components[slug];
    response = page(path, `${component.name}: ${componentTabLabels[tab]} — material`, tab === 'develop' ? `${component.name} API: options, methods, events and examples, for vanilla JS, Web Components, React, Vue, Svelte and Solid. Material Design 3 for the web.` : `How the ${component.name} page in Material Design 3 works with a keyboard and a screen reader: its roles, names and focus, in the material library.`, 'component-tab', {
      slug, componentHeader: componentHeader(slug, tab),
      // The framework switcher heads every tab, icons only, at the right.
      frameworksRow: frameworkChipsRow(() => true, 'docs-frameworks component-frameworks'),
      html: tab === 'develop' ? document.develop : withFigures(slug, document.accessibility),
      // Its sections, or the section itself where it has none.
      toc: tab === 'develop' ? [...document.developToc] : accessibilitySpec(slug) ? headingsToc(document.accessibility).filter(({ level }) => level > 2).map(({ id, title }) => ({ id, title })) : [{ id: 'accessibility', title: 'Accessibility' }],
      frameworks: document.frameworks && (tab === 'develop' || !!accessibilitySpec(slug)),
    });
  }
  else if (path === frameworksPath) {
    const index = renderDocument('frameworks')!;
    response = page(path, 'Frameworks — material', index.description, 'docs', { docCard, frameworkIndex: true, intro: index.summary });
  }
  else if (guideAt(path)) {
    const slug = guideAt(path)!;
    const document = withFrameworkChips(renderDocument(slug))!;
    // A Get started page's title is its header's, as the overviews' (shells/document.eta); every other guide's
    // title and status are a small header's (the owner, 2026-12-03).
    const heading = (startLines[slug] ? /<h1[^>]*>[\s\S]*?<\/h1>\n?/ : /<h1[^>]*>[\s\S]*?<\/h1>\s*(?:<div class="meta">[\s\S]*?<\/div>)?/).exec(document.html)?.[0];
    const figures = withDocsFigures(slug, heading ? document.html.replace(heading, '') : document.html);
    response = page(path, `${document.title} — material`, document.description, 'document', { ...document, html: figures.html, docFigures: figures.hasFigures, playground: null, heading, headline: startLines[slug], lead: startLines[slug] ? undefined : documentMeta(slug).lead, article: { created: documentMeta(slug).created, updated: documentMeta(slug).updated }, frameworkParent: frameworkPage ? frameworksPath : null });
  }
  else {
    const redirected = componentRedirect(path);
    response = redirected
      ? new Response(null, { status: 301, headers: { ...commonHeaders, Location: redirected + url.search } })
      : page(path, 'Page not found — material', 'This page could not be found.', 'not-found', {}, 404);
  }
  return request.method === 'HEAD' ? new Response(null, { status: response.status, headers: response.headers }) : response;
}
/** Metadata is fixed for this process: one registry fetch per preview start. */
const previewMetadata = await loadPreviewMetadata(process.env.MD3_PREVIEW);
// The preview site's Preview label is its own build (releases.ts).
setPreviewBuild(previewMetadata?.version);
export const createRequestHandler = (
  metadata: PreviewMetadata | null,
  options?: { onRender?: (key: string) => void; cache?: HtmlCache },
) => {
  const htmlCache = options?.cache ?? new HtmlCache();
  return async (request: Request): Promise<Response> => {
    const isHead = request.method === 'HEAD';
    const generation = htmlCache.generation;
    const key = process.env.MD3_LIVE_RELOAD_PORT ? null : htmlCacheKey(request);
    if (key) {
      const hit = htmlCache.get(key);
      if (hit) return htmlCache.response(hit, isHead);
    }
    const url = new URL(request.url);
    options?.onRender?.(`${url.pathname}${url.search}`);
    const routeReq = key && isHead ? new Request(request.url, { method: 'GET' }) : request;
    const rendered = await requestUrl.run(url, () => previewContext.run(metadata, async () =>
      previewResponse(await routeRequest(routeReq, metadata !== null), metadata, isHead && !key)));
    if (key && isCacheableHtmlResponse(rendered)) {
      const body = new Uint8Array(await rendered.arrayBuffer());
      const entry = { status: rendered.status, headers: [...rendered.headers.entries()], body };
      // A render started before an invalidation can finish after the cache was cleared.
      if (htmlCache.generation === generation) htmlCache.set(key, entry);
      return htmlCache.response(entry, isHead);
    }
    return isHead && key ? new Response(null, { status: rendered.status, headers: rendered.headers }) : rendered;
  };
};
const processHtmlCache = new HtmlCache();
export const handleRequest = createRequestHandler(previewMetadata, { cache: processHtmlCache });
if (import.meta.main) {
  // Both versions before the first page: never a page naming an older preview.
  await Promise.all([refreshReleases(), refreshPreviewBuild(), refreshProductionBuild()]);
  const server = Bun.serve({ port: Number(process.env.PORT || 4300), hostname: process.env.HOST || '127.0.0.1', fetch: handleRequest });
  watchReleases(() => processHtmlCache.clear());
  console.log(`md3.io ready at ${server.url}`);
}
