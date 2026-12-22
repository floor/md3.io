// Progressive enhancement only: the server remains the source of every page and head.
// https://developer.mozilla.org/en-US/docs/Web/API/NavigateEvent/intercept
// https://developer.mozilla.org/en-US/docs/Web/API/Element/moveBefore
import './site-content';
import { closeSiteNavigation } from './site-navigation';
import { wireDrawerExpandAll } from './drawer-expand';
import { preparePage, enterPage, leavePage, pageInitializations, updatingPageURL } from '../page-lifecycle';
import { currentAppearance } from './appearance';
import { applyTheme } from '../theme/theme-sheets';
import { frameworkBookmarkHref, frameworksPath, type FrameworkBookmarkGuide } from '../../shared/framework-bookmarks';
import { createWarmCache, shouldWarm, warmKey, type NetworkInfo, type WarmEntry } from './navigation-warm';

const shell = document.documentElement.dataset.navigationShell;
const content = document.getElementById('content');
const layout = document.querySelector('.layout-main');
const api = window.navigation;
const positions = new Map<string, [number, number]>();
let fallbackKey = history.state?.md3Navigation ?? crypto.randomUUID();
let renderedURL = location.href;
let navigatingURL: string | null = null;
let cancelDwell = () => {};
let request: AbortController | undefined;
// The page's own section drawer, not the shell's docked one (.site-rail-drawer, sent drawn too, and first in the page).
let persistentDrawer = document.querySelector<Drawer>('m-drawer.site-drawer:not(.site-rail-drawer m-drawer)');
const drawerStates = new Map<string, { expanded: string[]; scroll: number }>();
type Drawer = HTMLElement & { value: string; getExpandedSections?(): string[]; expandSection?(id: string): void };
const key = () => api?.currentEntry?.key ?? fallbackKey;
const remember = () => positions.set(key(), [scrollX, scrollY]);
if (!api) history.replaceState({ ...history.state, md3Navigation: fallbackKey }, '');
addEventListener('scroll', remember, { passive: true });
const status = document.createElement('span');
status.setAttribute('role', 'status');
status.setAttribute('aria-live', 'polite');
status.className = 'sr-only navigation-announcement';
document.body.append(status);

function eligible(url: URL) {
  // These HTML documents deliberately have a different shell and no site router.
  // Keep their native history entry rather than first committing an API intercept.
  const frame = /^\/preview\//.test(url.pathname);
  // The head resolves old bookmarks on the Frameworks index during a full load.
  const frameworkBookmark = url.pathname === frameworksPath && url.hash && url.hash !== '#frameworks';
  return !frame && !frameworkBookmark && url.origin === location.origin && /^https?:$/.test(url.protocol);
}
function excluded(link: Element | null | undefined) {
  return !!link?.closest('[data-full-load], [download], [target]');
}
async function fetchHtml(href: string, signal: AbortSignal): Promise<WarmEntry> {
  const response = await fetch(href, { signal, headers: { Accept: 'text/html' } });
  if (!response.ok || !response.headers.get('content-type')?.includes('text/html') || new URL(response.url).origin !== location.origin) {
    throw new Error('Not a site page');
  }
  return { url: response.url, html: await response.text() };
}
const warmedAssets = new Set<string>();
function warmPageAssets(entry: WarmEntry) {
  const headEnd = entry.html.indexOf('</head>');
  const snippet = headEnd >= 0 ? `${entry.html.slice(0, headEnd + 7)}<body></body></html>` : entry.html;
  const doc = new DOMParser().parseFromString(snippet, 'text/html');
  for (const link of pageStyles(doc)) {
    const href = new URL(link.getAttribute('href')!, location.origin).href;
    if (warmedAssets.has(href) || [...document.querySelectorAll<HTMLLinkElement>('head link[rel="stylesheet"]')].some(existing => existing.href === href)) continue;
    warmedAssets.add(href);
    // Warm as an inactive stylesheet (same mechanism styles() uses) so the CSS is fetched
    // and parsed without triggering Chrome's unused link[rel=preload] console warning.
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.media = 'not all';
    sheet.href = href;
    document.head.append(sheet);
  }
  try {
    for (const script of pageScripts(doc)) {
      const href = script.src.href;
      if (warmedAssets.has(href) || document.head.querySelector(`link[rel="modulepreload"][href="${CSS.escape(href)}"]`)) continue;
      warmedAssets.add(href);
      const preload = document.createElement('link');
      preload.rel = 'modulepreload';
      preload.href = href;
      document.head.append(preload);
    }
  } catch { /* ignore unmanaged script during speculative warm-up */ }
}
const warmCache = createWarmCache({ fetchHtml, onReady: warmPageAssets });
function warmableUrl(link: HTMLAnchorElement | undefined): URL | null {
  if (!link || !link.href || excluded(link)) return null;
  const connection = (navigator as Navigator & { connection?: NetworkInfo }).connection;
  if (!shouldWarm(connection)) return null;
  let url: URL;
  try { url = new URL(link.href); } catch { return null; }
  if (!eligible(url)) return null;
  if (url.pathname.startsWith('/api/') || url.pathname.endsWith('.md') || url.search) return null;
  const key = warmKey(url);
  if (key === warmKey(new URL(renderedURL)) || key === navigatingURL) return null;
  return url;
}
function anchorFromEvent(event: Event): HTMLAnchorElement | undefined {
  return event.composedPath().find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement);
}
function closeShell() {
  closeSiteNavigation();
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) dialog.close();
  for (const menu of document.querySelectorAll<HTMLElement & { hide?(): void }>('.header__themes m-menu')) menu.hide?.();
}
function move(node: Element, parent: Element, before: Node | null = null) {
  if (typeof parent.moveBefore === 'function') parent.moveBefore(node, before);
  else parent.insertBefore(node, before);
}
function drawerSignature(drawer: Element) {
  return [...drawer.querySelectorAll('m-drawer-item[href]')].map(item => item.getAttribute('href')).join('|');
}
/**
 * Another tab of the same component (Overview, Develop, Accessibility): the pages share their
 * hero and tab bar, so those stay as they are (the live scene keeps running) and only the
 * body under them changes.
 */
function sameComponentTabs(next: Document): boolean {
  const seed = (doc: Document | Element) => doc.querySelector<HTMLElement>('.component-hero .mtrl-pattern')?.dataset.seed;
  const here = content ? seed(content) : undefined;
  return !!here && here === seed(next) && !!content?.querySelector('.navigation-tabs') && !!next.querySelector('.navigation-tabs');
}
function swapBody(next: Document, keepHeader = false) {
  if (!content || !layout) throw new Error('Missing site shell');
  const nextMain = next.getElementById('content')!;
  const oldChildren = [...content.childNodes];
  const oldIndex = layout.querySelector(':scope > #section-index');
  const nextIndex = next.getElementById('section-index');
  const oldPane = persistentDrawer?.closest<HTMLElement>('.component-list, #sidebar');
  const previousScroll = oldPane?.scrollTop ?? 0;
  const signature = persistentDrawer ? drawerSignature(persistentDrawer) : '';
  if (persistentDrawer && oldPane) drawerStates.set(signature, {
    expanded: persistentDrawer.getExpandedSections?.() ?? [], scroll: previousScroll,
  });
  // Insert the destination while connected, then move the live drawer before removing
  // old content. moveBefore preserves its custom-element instance and pill animation.
  // Adopted, not imported: an import copies nodes without their shadow roots, so the
  // server-rendered material elements (cards, drawers) arrived empty and unstyled.
  // The destination drawer's selection, read before adoption empties the parsed page.
  const destinationValue = nextMain.querySelector('m-drawer')?.getAttribute('value') ?? nextIndex?.querySelector('m-drawer')?.getAttribute('value') ?? '';
  if (nextIndex) layout.insertBefore(document.adoptNode(nextIndex), content);
  content.append(...[...nextMain.childNodes].map(node => document.adoptNode(node)));
  if (keepHeader) {
    const fresh = (selector: string) => [...content.querySelectorAll<HTMLElement>(selector)].find(node => !oldChildren.some(old => old.contains(node)));
    const kept = (selector: string) => [...content.querySelectorAll<HTMLElement>(selector)].find(node => oldChildren.some(old => old.contains(node)));
    for (const selector of ['.component-hero', '.navigation-tabs']) {
      const old = kept(selector), incoming = fresh(selector);
      if (!old || !incoming) continue;
      // The destination's current tab, on the bar that stays.
      if (selector === '.navigation-tabs') for (const link of old.querySelectorAll('a')) {
        const current = incoming.querySelector(`a[href="${CSS.escape(link.getAttribute('href') ?? '')}"]`)?.getAttribute('aria-current');
        if (current) link.setAttribute('aria-current', current); else link.removeAttribute('aria-current');
      }
      move(old, incoming.parentElement!, incoming);
      incoming.remove();
    }
  }
  const replacement = [...layout.querySelectorAll<Drawer>('m-drawer.site-drawer:not(.site-rail-drawer m-drawer)')].find(drawer => drawer !== persistentDrawer && !oldChildren.some(node => node.contains(drawer)) && !oldIndex?.contains(drawer));
  const nextSignature = replacement ? drawerSignature(replacement) : '';
  if (replacement && persistentDrawer && nextSignature !== signature) {
    // Another section: use the destination's server-rendered drawer, exactly as a direct
    // load does. Re-filling a live drawer with another section's items can leave its
    // shadow list unrendered (a blank drawer after Docs).
    const previous = persistentDrawer;
    persistentDrawer = replacement;
    if (previous.closest('#navigation-drawer-parking')) previous.remove();
    const state = drawerStates.get(nextSignature);
    // Sections start open (section-drawer.ts): one closed earlier stays closed, unless the page is in it.
    if (state) for (const section of replacement.querySelectorAll<HTMLElement>('m-drawer-item:has(> m-drawer-item)')) {
      section.toggleAttribute('expanded', state.expanded.includes(section.getAttribute('value')!) || !!section.querySelector(`[href="${CSS.escape(location.pathname)}"]`));
    }
    queueMicrotask(() => {
      const pane = replacement.closest<HTMLElement>('.component-list, #sidebar');
      if (pane) pane.scrollTop = state?.scroll ?? 0;
      wireDrawerExpandAll(replacement.parentElement);
    });
  } else if (replacement && persistentDrawer) {
    // Same section: keep the live drawer so its selection pill animates to the new item.
    move(persistentDrawer, replacement.parentElement!, replacement);
    replacement.remove();
    const selected = destinationValue;
    persistentDrawer.value = selected;
    persistentDrawer.setAttribute('value', selected);
    // Declarative changes are observed in a microtask; expand through the public API.
    queueMicrotask(() => {
      if (persistentDrawer) persistentDrawer.value = selected;
      const state = drawerStates.get(nextSignature);
      for (const id of state?.expanded ?? []) persistentDrawer?.expandSection?.(id);
      const current = persistentDrawer?.querySelector(`m-drawer-item[href="${CSS.escape(new URL(location.href).pathname)}"]`);
      // A group with its own page (Styles' Shape, Patterns) opens when that page is the one shown,
      // as a group opens on one of its pages (the owner, 2026-12-22: "like in components").
      const isGroup = !!current && [...current.children].some(child => child.localName === 'm-drawer-item');
      const family = isGroup ? current : current?.parentElement;
      if (family?.localName === 'm-drawer-item') persistentDrawer?.expandSection?.(family.getAttribute('value')!);
      const pane = persistentDrawer?.closest<HTMLElement>('.component-list, #sidebar');
      if (pane) pane.scrollTop = state?.scroll ?? previousScroll;
      wireDrawerExpandAll(persistentDrawer?.parentElement);
    });
  } else if (replacement) persistentDrawer = replacement;
  else if (persistentDrawer) {
    let parking = document.getElementById('navigation-drawer-parking');
    if (!parking) { parking = document.createElement('div'); parking.id = 'navigation-drawer-parking'; parking.hidden = true; document.body.append(parking); }
    move(persistentDrawer, parking);
  }
  oldIndex?.remove();
  for (const node of oldChildren) node.remove();
  document.body.className = next.body.className;
  document.querySelector('.skip-link')?.setAttribute('href', next.querySelector('.skip-link')?.getAttribute('href') ?? '#content');
  const nextLinks = next.querySelectorAll('.site-nav-link');
  document.querySelectorAll('.site-nav-link').forEach((link, index) => {
    const current = nextLinks[index]?.getAttribute('aria-current');
    if (current) link.setAttribute('aria-current', current); else link.removeAttribute('aria-current');
  });
  const railSelector = '#site-primary-rail m-navigation-rail';
  const railValue = next.querySelector(railSelector)?.getAttribute('value');
  const rail = document.querySelector<HTMLElement & { value: string | null }>(railSelector);
  if (railValue) rail?.setAttribute('value', railValue); else rail?.removeAttribute('value');
  // After a click the element follows its property, not the attribute: Back needs both.
  if (rail && customElements.get('m-navigation-rail')) rail.value = railValue ?? null;
}
function pageScripts(doc: Document, origin = location.origin) {
  return [...doc.querySelectorAll<HTMLScriptElement>('script[type="module"][src]')].flatMap(script => {
    const src = new URL(script.getAttribute('src')!, origin);
    // Third-party scripts the host injects into every page (Cloudflare Web Analytics in
    // production) already run once in the shell; they are not page modules.
    if (src.origin !== origin) return [];
    const match = /^\/dist\/(catalog|examples|playground-material|playground|styles|theme-app|colour-lab|specs)(?:\.[a-f0-9]{10})?\.js$/.exec(src.pathname);
    if (/^\/dist\/site(?:\.[a-f0-9]{10})?\.js$/.test(src.pathname)) return [];
    if (!match) throw new Error('Unmanaged page script');
    return [{ src, name: match[1]! }];
  });
}
const pageStyles = (doc: Document) => [...doc.querySelectorAll<HTMLLinkElement>('head link[rel="stylesheet"]')]
  .filter(link => new URL(link.getAttribute('href')!, location.origin).pathname.startsWith('/dist/css/'));
const headSelector = 'meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"], link[rel="alternate"][type="text/markdown"], script[type="application/ld+json"], [data-page-head]';
function swapHead(next: Document, url: URL) {
  document.title = next.title;
  document.querySelectorAll(`head > :is(${headSelector})`).forEach(node => node.remove());
  for (const node of next.head.querySelectorAll(headSelector)) document.head.append(document.importNode(node, true));
  // Keep runtime theme, direction (the Style and contrast menu's), package-manager and release choices.
  // Server attributes such as lang and framework still follow the destination, then its URL/storage preference.
  for (const attribute of [...document.documentElement.attributes]) {
    if (!attribute.name.startsWith('data-theme') && !['data-nav-drawer-leaving', 'data-site-theme', 'data-preview-mode', 'data-package-manager', 'data-release', 'dir', 'style'].includes(attribute.name)) document.documentElement.removeAttribute(attribute.name);
  }
  for (const attribute of next.documentElement.attributes) document.documentElement.setAttribute(attribute.name, attribute.value);
  let saved: string | null = null;
  try { saved = localStorage.getItem('md3-example-framework'); } catch { /* Optional storage. */ }
  // Documentation pages, Docs' and a component's Develop and Accessibility tabs, honour ?framework=.
  const asked = /^\/(get-started\/[a-z-]+\/|core\/|components\/[a-z-]+\/(develop|accessibility)\/)/.test(url.pathname) && !/^\/(get-started\/frameworks|core\/architecture\/(factory|web-components))\//.test(url.pathname) ? url.searchParams.get('framework') : null;
  const frameworks = ['vanilla', 'html', 'react', 'vue', 'svelte', 'solid'];
  const framework = asked && frameworks.includes(asked) ? asked : saved;
  if (framework && frameworks.includes(framework)) {
    document.documentElement.dataset.framework = framework;
    if (framework === asked) try { localStorage.setItem('md3-example-framework', framework); } catch { /* Optional storage. */ }
  }
}
async function styles(next: Document, signal: AbortSignal) {
  const needed = [...next.querySelectorAll<HTMLLinkElement>('head link[rel="stylesheet"]:not([data-theme-sheet])')];
  await Promise.all(needed.map(sheet => {
    const href = new URL(sheet.getAttribute('href')!, location.origin).href;
    const existing = [...document.querySelectorAll<HTMLLinkElement>('head link[rel="stylesheet"]')].find(link => link.href === href);
    if (existing?.sheet) return;
    const link = existing ?? document.importNode(sheet, true);
    link.href = href;
    if (!existing) link.media = 'not all';
    return new Promise<void>((resolve, reject) => {
      const clean = () => { link.removeEventListener('load', loaded); link.removeEventListener('error', failed); signal.removeEventListener('abort', failed); };
      const loaded = () => { clean(); resolve(); };
      const failed = () => { clean(); if (!existing) link.remove(); reject(new Error('Stylesheet unavailable')); };
      link.addEventListener('load', loaded, { once: true });
      link.addEventListener('error', failed, { once: true });
      signal.addEventListener('abort', failed, { once: true });
      if (!existing) document.head.append(link);
    });
  }));
}
// Only the closing modal drawer is snapshotted: it slides out while the page changes live
// behind it. Nothing else is captured, so nothing can be stretched between two pages.
function nameTransitionContent() {
  document.documentElement.style.viewTransitionName = 'none';
  // Shell chrome stays out of snapshots, so the real drawer pill keeps animating on screen.
  for (const shellElement of document.querySelectorAll<HTMLElement>('.header, #site-primary-rail, #site-primary-bar, .release-toolbar, m-drawer.site-drawer')) shellElement.style.viewTransitionName = 'none';
  // The modal drawer leaves as part of the same transition: it slides out from its last frame
  // while the content changes behind it, instead of vanishing when the page swaps.
  const modalDrawer = document.querySelector<HTMLDialogElement>('#site-nav-dialog');
  if (modalDrawer?.open) {
    modalDrawer.style.viewTransitionName = 'site-nav-drawer';
    document.documentElement.dataset.navDrawerLeaving = '';
  } else if (modalDrawer) modalDrawer.style.viewTransitionName = '';
  content!.style.viewTransitionName = '';
}
function hashTarget(url: URL) {
  let id: string;
  try { id = decodeURIComponent(url.hash.slice(1)); } catch { id = url.hash.slice(1); }
  const target = document.getElementById(id) ?? document.getElementById(`${document.documentElement.dataset.framework}-${id}`);
  return target?.classList.contains('doc-anchor-alias') ? target.parentElement : target;
}
// A same-document bookmark can also arrive after the index was swapped in.
addEventListener('hashchange', () => {
  if (location.pathname !== frameworksPath) return;
  const data = document.getElementById('framework-bookmarks')?.textContent;
  if (!data) return;
  let saved: string | null = null;
  try { saved = localStorage.getItem('md3-example-framework'); } catch { /* Optional storage. */ }
  const landing = frameworkBookmarkHref(new URL(location.href), JSON.parse(data) as FrameworkBookmarkGuide[], saved);
  if (landing) location.replace(landing);
});
let landing: AbortController | undefined;
/**
 * Arrives on an anchor at once, and stays on it while the page draws: the figures above it take their size after it
 * has landed (a picker's is all drawn on the client). Until the reader moves, or for a few seconds.
 * A scroll that is not ours, on a page that did not change, is the reader's (Find in page, a screen reader).
 */
function land(target: HTMLElement) {
  landing?.abort();
  const { signal } = landing = new AbortController();
  const stop = () => landing?.signal === signal && landing.abort();
  // Each frame: a page can shrink and grow back between two, or grow under an anchor it was too short to reach.
  let changed = true, left = 0, height = 0, place = 0;
  const changes = new MutationObserver(() => { changed = true; });
  changes.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  signal.addEventListener('abort', () => changes.disconnect());
  const stay = () => {
    if (signal.aborted) return;
    if (!target.isConnected) { stop(); return; }
    const { scrollHeight } = document.documentElement;
    const top = target.getBoundingClientRect().top + scrollY;
    if (!changed && scrollHeight === height && Math.abs(top - place) < 1 && Math.abs(scrollY - left) > 1) { stop(); return; }
    target.scrollIntoView({ behavior: 'instant' });
    changed = false; left = scrollY; height = scrollHeight; place = top;
    requestAnimationFrame(stay);
  };
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'click', 'popstate']) addEventListener(type, stop, { passive: true, capture: true, signal });
  setTimeout(stop, 8000);
  // The browser's own scroll anchoring would move the page again, after it.
  const { style } = document.documentElement;
  style.overflowAnchor = 'none';
  signal.addEventListener('abort', () => { style.overflowAnchor = ''; });
  stay();
}
/** Where the component tabs stick: the scroll at which the hero has left and the bar meets its sticky top. */
function stuckAt(): number {
  const tabs = content?.querySelector<HTMLElement>('.navigation-tabs');
  const hero = content?.querySelector<HTMLElement>('.component-hero');
  if (!tabs || !hero) return Infinity;
  // The bar's place in the flow: under the hero, 8px apart (.component-hero's margin).
  const natural = hero.getBoundingClientRect().bottom + scrollY + 8;
  return Math.max(0, natural - (parseFloat(getComputedStyle(tabs).top) || 0));
}
/**
 * After a tab switch the tabs stay where they were: stuck at the top, the new body starts
 * under them; not yet stuck, the page does not move. Focus goes to the page's title, as on
 * any navigation, without scrolling.
 */
function keepTabs(scrolled: number) {
  const tabs = content?.querySelector<HTMLElement>('.navigation-tabs');
  const hero = content?.querySelector<HTMLElement>('.component-hero');
  const title = content?.querySelector<HTMLElement>('h1');
  if (title) { if (!title.hasAttribute('tabindex')) title.tabIndex = -1; title.dataset.landed = ''; title.focus({ preventScroll: true }); }
  if (!tabs || !hero) return;
  // A component's tabs after Overview go further (the owner: the playground 2026-11-26, Develop and
  // Accessibility 2026-11-27): the hero scrolls out of view and the tabs stick, so the tab's body has the
  // window below them. Overview, and the specs pages, keep the page where it was.
  const stuck = stuckAt();
  const current = tabs.querySelector('[aria-current="page"]');
  const beyondOverview = !hero.classList.contains('specs-hero') && !!current && current !== tabs.querySelector('.navigation-tabs__tab');
  // The hero glides away (the owner, 2026-11-27); a reduced-motion setting makes it a jump. Tabs already stuck
  // stay put: the new body starts under them, with no scroll to see (the owner, 2026-11-29).
  const glides = scrolled < stuck - 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (beyondOverview && glides) { scrollTo({ left: 0, top: scrolled, behavior: 'instant' }); scrollTo({ left: 0, top: stuck, behavior: 'smooth' }); }
  else if (beyondOverview) scrollTo({ left: 0, top: stuck, behavior: 'instant' });
  else scrollTo({ left: 0, top: Math.min(scrolled, stuck), behavior: 'instant' });
  status.textContent = document.title;
}
function restore(url: URL, position?: [number, number]) {
  // Tab goes on from where the page lands: its anchor, or its title (a component hands the focus on inside).
  const anchor = !position && url.hash ? hashTarget(url) : null;
  const target = (anchor?.localName.includes('-') ? null : anchor) ?? content?.querySelector<HTMLElement>('h1') ?? content;
  if (target) {
    // A control has its own place in the Tab order.
    if (!target.hasAttribute('tabindex') && target.tabIndex < 0) {
      target.tabIndex = -1;
      if (target === anchor) target.dataset.landed = '';
    }
    if (/^H[1-6]$/.test(target.tagName)) target.dataset.landed = '';
    target.focus({ preventScroll: true });
  }
  // A new page starts where it lands, at once: the site's smooth scrolling (shell.css) is for
  // moving within a page, not for arriving on another.
  if (position) scrollTo({ left: position[0], top: position[1], behavior: 'instant' });
  else if (anchor) land(anchor);
  else if (!url.hash) scrollTo({ left: 0, top: 0, behavior: 'instant' });
  status.textContent = document.title;
}
/** Dynamic imports cannot be cancelled; stop waiting on them when a visit expires. */
function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const aborted = () => reject(signal.reason);
    if (signal.aborted) { reject(signal.reason); return; }
    signal.addEventListener('abort', aborted, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', aborted));
  });
}
async function navigate(url: URL, position: [number, number] | undefined, commit: () => void, outerSignal?: AbortSignal) {
  cancelDwell();
  const targetKey = warmKey(url);
  navigatingURL = targetKey;
  request?.abort();
  const controller = new AbortController();
  request = controller;
  const { signal } = controller;
  let superseded = false;
  const abortForNavigation = () => { if (!updatingPageURL) { superseded = true; controller.abort(); } };
  outerSignal?.addEventListener('abort', abortForNavigation, { once: true });
  // A timeout falls back to a full page load, so it must only catch a stalled request.
  const timer = setTimeout(() => controller.abort('timeout'), 15000);
  let swapped = false;
  let leaving: Animation | undefined;
  try {
    const warmed = warmCache.take(url);
    const fetched = warmed
      ? await abortable(warmed, signal).catch(() => (signal.aborted ? Promise.reject(signal.reason) : fetchHtml(url.href, signal)))
      : await fetchHtml(url.href, signal);
    const next = parsePage(fetched.html);
    if (next.documentElement.dataset.navigationShell !== shell || !next.getElementById('content') || !next.querySelector('.layout-main')) throw new Error('Different layout');
    // A redirected URL needs the server's normal history semantics.
    if (new URL(fetched.url).pathname !== url.pathname || new URL(fetched.url).search !== url.search) throw new Error('Redirect');
    await styles(next, signal);
    if (signal.aborted) throw signal.reason;
    // Load module code while the old page remains visible and interactive. Registration
    // is inert until enterPage receives the destination's actual content root.
    preparePage();
    const scripts = pageScripts(next);
    for (const script of scripts) {
      await abortable(import(script.src.href), signal);
      if (signal.aborted) throw signal.reason;
    }
    if (next.querySelector('.docs-frameworks')) await abortable(import('./docs-frameworks'), signal);
    if (next.querySelector('m-drawer.site-drawer')) await abortable(import('../catalog/drawer').then(module => module.defineSiteDrawer()), signal);
    if (signal.aborted) throw signal.reason;
    // The new page fades in where the old one was: no snapshots, so nothing to stretch between
    // two pages of different heights, nothing for the browser to abort, and the rail and the
    // drawer stay live throughout. Only a closing modal drawer uses a view transition, to slide
    // out over the whole window while the page changes behind it.
    const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A same-page link is an ordinary page visit, including the first contents entry.
    // Only a move to a different component tab keeps the hero and sticky bar in place.
    const tabSwitch = new URL(renderedURL).pathname !== url.pathname && sameComponentTabs(next);
    const scrolled = scrollY;
    const modalClosing = !!document.querySelector<HTMLDialogElement>('#site-nav-dialog')?.open;
    const transitionEnabled = motion && modalClosing && !!document.startViewTransition;
    const swap = async () => {
      if (signal.aborted) return;
      swapped = true;
      closeShell();
      leavePage();
      commit();
      swapHead(next, url);
      // The header is moved between the two bodies, and Chromium's scroll follows it: no scroll anchoring, no
      // smooth scrolling of that correction, and the position put back before anything is painted.
      const root = document.documentElement;
      const { overflowAnchor, scrollBehavior } = root.style;
      if (tabSwitch) { root.style.overflowAnchor = 'none'; root.style.scrollBehavior = 'auto'; }
      try {
        swapBody(next, tabSwitch);
        if (tabSwitch) scrollTo({ left: 0, top: position ? position[1] : Math.min(scrolled, stuckAt()), behavior: 'instant' });
      } finally { if (tabSwitch) { root.style.overflowAnchor = overflowAnchor; root.style.scrollBehavior = scrollBehavior; } }
      if (transitionEnabled) nameTransitionContent();
      for (const link of pageStyles(document)) {
        const wanted = pageStyles(next).find(sheet => new URL(sheet.getAttribute('href')!, location.origin).href === link.href);
        link.media = wanted?.media ?? 'not all';
      }
      const { theme, mode } = currentAppearance();
      const scopes = [...content!.querySelectorAll<HTMLElement>('.playground--material, .docs-frameworks')];
      for (const scope of scopes) scope.dataset.themeMode = mode;
      await abortable(applyTheme(document, theme, scopes), signal);
      enterPage(['site-content', ...(content!.querySelector('#styles-export, [data-theme-reset]') ? ['styles-panel'] : []), ...scripts.map(script => script.name), ...(content!.querySelector('.docs-frameworks') ? ['docs-frameworks'] : [])]);
      await abortable(applyTheme(document, currentAppearance().theme, scopes), signal);
      renderedURL = location.href;
      if (tabSwitch && !position && !url.hash) keepTabs(scrolled);
      else restore(new URL(location.href), position);
      document.dispatchEvent(new CustomEvent('md3:navigated', { detail: { url: renderedURL, initializations: { ...pageInitializations } } }));
    };
    if (transitionEnabled) {
      nameTransitionContent();
      const transition = document.startViewTransition(swap);
      // A newer navigation can skip an in-flight animation without failing its swap.
      void transition.ready.catch(() => {});
      void transition.finished.catch(() => {}).finally(() => { delete document.documentElement.dataset.navDrawerLeaving; });
      await transition.updateCallbackDone;
    } else {
      // Material's fade-through, outgoing half: once the next page is ready, the old one fades
      // out (90ms), so the page is never blank while the next one loads.
      if (motion && !tabSwitch) {
        leaving = content!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
        await leaving.finished.catch(() => {});
      }
      if (signal.aborted) throw signal.reason;
      await swap();
      // Material's fade-through, incoming half: the new page fades in where the old one was.
      leaving?.cancel();
      leaving = undefined;
      // A tab switch fades in only the body under the tabs; any other page fades in whole.
      const incoming = tabSwitch ? [...content!.querySelectorAll<HTMLElement>('.navigation-tabs ~ *')] : [content!];
      if (motion && swapped) for (const element of incoming) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 210, easing: 'cubic-bezier(0, 0, 0.2, 1)' });
    }
  } catch (error) {
    if (request === controller && !superseded) {
      console.warn(`${url.pathname} could not load in place; loading the whole page.`, error);
      // The API has already committed the destination entry; reload that entry.
      // A failed click fallback has not pushed yet, so preserve its source entry.
      if (api) location.replace(url.href);
      else location.assign(url.href);
    }
  } finally {
    clearTimeout(timer);
    if (navigatingURL === targetKey) navigatingURL = null;
    outerSignal?.removeEventListener('abort', abortForNavigation);
    // An outgoing fade never outlives its navigation: nothing swapped in, the old page shows
    // again; swapped in and then superseded (slow theme CSS), the new page must not stay at
    // opacity 0 under a later navigation that does not fade (the modal's view transition).
    leaving?.cancel();
  }
}
/**
 * The fetched page as a document, with its declarative shadow roots: the server renders
 * material elements (the cards, the drawer) with `<template shadowrootmode>`, which
 * DOMParser leaves as inert templates, so those elements arrived unstyled and empty.
 */
function parsePage(html: string): Document {
  // Parsed without scripting, a <noscript>'s content becomes real elements: its style (the specs matrix's open rows,
  // its controls hidden) would apply on a page whose scripts run. They do here, so it goes.
  const withoutNoscript = (page: Document) => { for (const element of page.querySelectorAll('noscript')) element.remove(); return page; };
  const parse = (Document as unknown as { parseHTMLUnsafe?: (html: string) => Document }).parseHTMLUnsafe;
  if (parse) return withoutNoscript(parse(html));
  const page = withoutNoscript(new DOMParser().parseFromString(html, 'text/html'));
  // A shadow root's own content can hold further templates: attach those first.
  const attach = (scope: ParentNode): void => {
    for (const template of [...scope.querySelectorAll<HTMLTemplateElement>('template[shadowrootmode]')]) {
      attach(template.content);
      const host = template.parentElement;
      if (!host || host.shadowRoot) continue;
      const root = host.attachShadow({ mode: template.getAttribute('shadowrootmode') === 'closed' ? 'closed' : 'open', delegatesFocus: template.hasAttribute('shadowrootdelegatesfocus') });
      root.append(template.content);
      template.remove();
    }
  };
  attach(page);
  return page;
}
// A reload, or a return, has its own scroll to go back to.
if (location.hash && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'navigate') {
  const anchor = hashTarget(new URL(location.href));
  if (anchor) land(anchor);
}
if (shell && content && layout) {
  // Warm eligible same-site links on hover (80 ms dwell), focus, and touchstart.
  // Listen for pointerleave on the anchor itself (not pointerout on document) so
  // shadow-DOM retargeting inside m-navigation-rail / m-drawer never cancels dwell.
  let dwellTimer = 0;
  let dwellLink: HTMLAnchorElement | undefined;
  let unbindLeave: (() => void) | undefined;
  cancelDwell = () => {
    clearTimeout(dwellTimer);
    dwellTimer = 0;
    unbindLeave?.();
    unbindLeave = undefined;
    dwellLink = undefined;
  };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    const link = anchorFromEvent(event);
    if (link === dwellLink) return;
    cancelDwell();
    const url = warmableUrl(link);
    if (!url || !link) return;
    dwellLink = link;
    const onLeave = () => cancelDwell();
    link.addEventListener('pointerleave', onLeave, { once: true });
    unbindLeave = () => link.removeEventListener('pointerleave', onLeave);
    dwellTimer = window.setTimeout(() => { cancelDwell(); void warmCache.warm(url); }, 80);
  };
  // Moves as well as overs: Chrome can report pointermove without pointerover
  // on initial hover or after a transition (see site-navigation.ts).
  document.addEventListener('pointerover', onPointer, { passive: true });
  document.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('focusin', event => {
    const url = warmableUrl(anchorFromEvent(event));
    if (url) void warmCache.warm(url);
  }, { passive: true });
  document.addEventListener('touchstart', event => {
    const url = warmableUrl(anchorFromEvent(event));
    if (url) void warmCache.warm(url);
  }, { passive: true });

  if (api) {
    api.addEventListener('navigate', event => {
      const url = new URL(event.destination.url);
      if (!event.canIntercept || event.hashChange && !!url.hash || event.downloadRequest !== null || event.formData || event.navigationType === 'reload' || !eligible(url) || excluded(event.sourceElement)) return;
      // Do not intercept replaceState/pushState used by framework chips and theme links.
      if (event.navigationType !== 'traverse' && !event.sourceElement) return;
      remember();
      const position = event.navigationType === 'traverse' ? positions.get(event.destination.key) : undefined;
      event.intercept({ focusReset: 'manual', scroll: 'manual', handler: () => navigate(url, position, () => {}, event.signal) });
    });
  } else {
    history.scrollRestoration = 'manual';
    document.addEventListener('click', event => {
      const link = event.composedPath().find(node => node instanceof HTMLAnchorElement) as HTMLAnchorElement | undefined;
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !link || excluded(link)) return;
      const url = new URL(link.href);
      if (!eligible(url)) return;
      event.preventDefault();
      remember();
      if (url.pathname === location.pathname && url.search === location.search && url.hash) {
        request?.abort();
        if (url.href !== location.href) {
          fallbackKey = crypto.randomUUID();
          history.pushState({ md3Navigation: fallbackKey }, '', url);
        }
        renderedURL = url.href;
        restore(url);
        remember();
        return;
      }
      void navigate(url, undefined, () => {
        fallbackKey = crypto.randomUUID();
        history.pushState({ md3Navigation: fallbackKey }, '', url);
      });
    });
    addEventListener('popstate', () => {
      fallbackKey = history.state?.md3Navigation ?? crypto.randomUUID();
      const url = new URL(location.href);
      if (new URL(renderedURL).pathname === url.pathname && new URL(renderedURL).search === url.search) { restore(url, positions.get(key())); renderedURL = url.href; return; }
      void navigate(url, positions.get(key()), () => {});
    });
  }
}
