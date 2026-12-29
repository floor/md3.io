import { isHiddenPath } from '../src/shared/visibility';
import assert from 'node:assert/strict';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import { handleRequest } from '../server';
import * as panel from './panel-driver';
import { addonsPublic, stylesPublic } from '../src/shared/visibility';

const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch: handleRequest });
const browser = await chromium.launch();
const output = resolve(import.meta.dir, '../analysis/browser/client-navigation');
await mkdir(output, { recursive: true });
const href = (path: string) => new URL(path, server.url).href;
const reactGuide = '/core/frameworks/react/';
const paths = ['/components/button/', '/get-started/', '/why/', '/get-started/installation/', '/get-started/upgrading/', '/core/frameworks/', reactGuide, '/styles/color/', '/styles/shape/', '/styles/typography/', '/styles/themes/', '/styles/color-lab/', '/components/'];
// Compare the page's actual content; scripts, transient status and framework-generated
// app controls are tested separately below rather than included as prose.
async function mainText(page: Page) {
  return page.locator('#content').evaluate(main => {
    const clone = main.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('script, style, noscript, [role="status"], #playground-status, #styles-status, #theme-app, #colour-lab, #generated-code').forEach(node => node.remove());
    return clone.textContent?.replace(/\s+/g, ' ').trim();
  });
}
async function settled(page: Page) {
  if (await page.locator('#preview').count()) await page.frameLocator('#preview').locator('#stage > *').first().waitFor({ state: 'attached' });
  if (await page.locator('#theme-app').count()) await page.locator('#theme-app button').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}
async function listenerCount(page: Page) {
  const session = await page.context().newCDPSession(page);
  const counts: number[] = [];
  for (const expression of ['window', 'document']) {
    const { result } = await session.send('Runtime.evaluate', { expression });
    const { listeners } = await session.send('DOMDebugger.getEventListeners', { objectId: result.objectId! });
    counts.push(listeners.length);
  }
  await session.detach();
  return counts;
}
// The shell's one section drawer, beside the rail.
const RAIL_DRAWER = '.site-rail-drawer m-drawer';
// The sections with a drawer: a hidden section (src/shared/visibility.ts) has none.
// Get started and Core have theirs since Develop left the rail (the owner, 2026-12-22).
const drawerSections = ['components', 'get-started', 'core', 'styles', ...(addonsPublic ? ['addons'] : [])];
try {
  // Both paths run the same navigation and widget assertions; removing the API before
  // modules load exercises Safari/older-browser click and popstate enhancement.
  for (const fallback of [false, true]) {
    // From 1600px the rail's drawer is docked open: the section list a person sees.
    const context = await browser.newContext({ viewport: { width: 1700, height: 900 }, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
    if (fallback) await context.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined }));
    await context.addInitScript(() => {
      (window as any).visits = [];
      document.addEventListener('md3:navigated', event => (window as any).visits.push((event as CustomEvent).detail));
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    // An element "already defined by another script" is a second copy of material on the page: a warning, and a fault here.
    page.on('console', message => { if (message.type() === 'error' || message.text().includes('is already defined by another script')) errors.push(message.text()); });
    await page.goto(href('/components/button/'));
    await settled(page);
    await page.locator(RAIL_DRAWER + ':defined').waitFor();
    const drawer = await page.locator(RAIL_DRAWER).elementHandle();
    const header = await page.locator('#site-primary-rail').elementHandle();
    const drawerInstance = await drawer!.evaluateHandle(node => (node as any).component);
    let previous = '/components/button/';
    const section = (path: string) => path.split('/')[1];
    const go = async (path: string) => {
      console.log(`  ${fallback ? 'click fallback' : 'Navigation API'}: ${path}`);
      const visits = await page.evaluate(() => (window as any).visits.length);
      await page.evaluate(path => {
        const link = document.createElement('a'); link.href = path; document.body.append(link); link.click(); link.remove();
      }, path);
      await page.waitForFunction(n => (window as any).visits.length === n + 1, visits);
      assert.equal(new URL(page.url()).pathname, new URL(path, server.url).pathname);
      // The rail's drawer belongs to the shell: it stays mounted on every navigation (its
      // selection pill animates within a section; another section's rows replace its own).
      assert.equal(await drawer!.evaluate((node, selector) => node === document.querySelector(selector), RAIL_DRAWER), true, `${path}: drawer stays mounted`);
      assert.equal(await drawerInstance.evaluate((instance, selector) => instance === (document.querySelector(selector) as any)?.component, RAIL_DRAWER), true, `${path}: drawer component remains mounted`);
      // Docked (from 1600px), a page with a section shows that section's rows, the page current.
      if (drawerSections.includes(section(path)!) && page.viewportSize()!.width >= 1600) {
        await page.waitForFunction(([selector, current]) => {
          const next = document.querySelector(selector);
          return !!next?.checkVisibility() && next.shadowRoot?.querySelector('a[aria-current="page"]')?.getAttribute('href') === current;
        // A hidden Styles page is not a row: the overview is current, as its rail item.
        // A component's tabs (Playground, Develop, Accessibility) are one page in the drawer: the component's.
        }, [RAIL_DRAWER, isHiddenPath(path) && path.startsWith('/styles/') ? '/styles/' : new URL(path, server.url).pathname.replace(/(?:playground|develop|accessibility)\/$/, '')] as const).catch(async error => {
          const state = await page.evaluate(selector => { const next = document.querySelector(selector) as any; const panel = next?.parentElement as HTMLElement | null; return { visible: next?.checkVisibility(), open: panel?.hasAttribute('data-open'), section: panel?.dataset.section, value: next?.value, current: next?.shadowRoot?.querySelector('a[aria-current="page"]')?.getAttribute('href') ?? null }; }, RAIL_DRAWER);
          throw new Error(`${path}: the docked drawer does not show the page: ${JSON.stringify(state)}`, { cause: error });
        });
      }
      previous = path;
      assert.equal(await header!.evaluate(node => node === document.querySelector('#site-primary-rail')), true, `${path}: the rail stays mounted`);
      await settled(page);
      const direct = await context.newPage();
      await direct.goto(href(path));
      await settled(direct);
      assert.equal(await page.title(), await direct.title(), `${path}: title`);
      assert.equal(await page.locator('h1').first().textContent(), await direct.locator('h1').first().textContent(), `${path}: h1`);
      for (const selector of ['meta[name="description"]', 'link[rel="canonical"]', 'meta[property="og:url"]']) {
        const attr = selector.startsWith('link') ? 'href' : 'content';
        assert.equal(await page.locator(selector).getAttribute(attr), await direct.locator(selector).getAttribute(attr), `${path}: ${selector}`);
      }
      const markdown = (target: Page) => target.locator('head').evaluate(head => head.querySelector('link[rel="alternate"][type="text/markdown"]')?.getAttribute('href') ?? null);
      assert.equal(await markdown(page), await markdown(direct), `${path}: Markdown twin`);
      assert.equal(await mainText(page), await mainText(direct), `${path}: direct and swapped main text`);
      // A server-rendered material element keeps the shadow root the server sent (a swap
      // that copies nodes drops it, and the element shows empty and unstyled).
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#content [data-mtrl-ssr]')].filter(element => !element.shadowRoot).map(element => element.localName)), [], `${path}: swapped elements lost their shadow roots`);
      assert.deepEqual(await page.locator('head script[type="application/ld+json"]').allTextContents(), await direct.locator('head script[type="application/ld+json"]').allTextContents());
      await direct.close();
      // Focus goes to the section the address names, or to the title: Tab goes on from there.
      const anchor = path.split('#')[1];
      assert.equal(await page.evaluate(id => id
        ? document.activeElement === (document.getElementById(id) ?? document.getElementById(`${document.documentElement.dataset.framework}-${id}`))
        : !!document.activeElement?.matches('h1, #content'), anchor), true, `${path}: focus moves to content (active: ${await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 250))})`);
    };
    // Start with a real drawer click (including the selected-pill API and section state).
    await page.locator(RAIL_DRAWER).getByRole('button', { name: 'Navigation', exact: true }).click();
    const visits = await page.evaluate(() => (window as any).visits.length);
    await page.locator(RAIL_DRAWER).getByRole('link', { name: 'Icon buttons', exact: true }).click();
    await page.waitForFunction(n => (window as any).visits.length === n + 1, visits);
    assert.equal(await drawer!.evaluate((node, selector) => node === document.querySelector(selector), RAIL_DRAWER), true);
    await page.locator(RAIL_DRAWER).getByRole('link', { name: 'Icon buttons', exact: true }).getAttribute('aria-current').then(value => assert.equal(value, 'page'));
    // Sections start closed but the current page's (the owner, 2026-12-04): the one the click opened stays open,
    // the destination's opens, the others stay closed.
    assert.deepEqual(await drawer!.evaluate(node => ['navigation', 'buttons', 'sheets'].map(id => (node as any).isSectionExpanded(id))), [true, true, false], 'the drawer sections keep their state');
    // The playground and its settings are on the Playground tab since the component tabs.
    await go('/components/button/playground/');
    await panel.choose(page, 'variant', 'outlined');
    await page.waitForFunction(() => document.querySelector<HTMLIFrameElement>('#preview')?.contentDocument?.querySelector('.mtrl-button--outlined'));
    await panel.showCode(page, true);
    await page.getByRole('button', { name: 'Copy code', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Code copied' }).waitFor();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /outlined/);
    await page.evaluate(() => localStorage.setItem('md3-example-framework', 'vue'));
    for (const path of paths.slice(1)) {
      await go(path);
      if (path === reactGuide) {
        assert.equal(await page.locator('#content h1').textContent(), 'React');
        assert.equal(await page.locator('main .docs-frameworks').count(), 0);
        assert.match((await page.locator('main .md pre').first().textContent()) ?? '', /material\/react/);
        assert.equal(await page.evaluate(() => localStorage.getItem('md3-example-framework')), 'vue');
      }
      if (path === '/styles/typography/') {
        assert.equal(await page.locator('#content h1').textContent(), 'Typography');
        assert.ok(await page.locator('m-card.type-card').count() >= 15, 'Typography arrives with its cards');
      }
    }
    await go(reactGuide + '?framework=solid');
    assert.equal(await page.locator('html').getAttribute('data-framework'), 'vue');
    assert.equal(await page.evaluate(() => localStorage.getItem('md3-example-framework')), 'vue');
    await page.evaluate(() => scrollTo({ top: 500, behavior: 'instant' }));
    const scroll = await page.evaluate(() => scrollY);
    await go('/styles/color/');
    await page.goBack();
    await page.waitForFunction(() => location.pathname === '/core/frameworks/react/' && document.querySelector('#events'));
    await page.waitForFunction(y => Math.abs(scrollY - y) < 2, scroll);
    await page.goForward();
    await page.waitForFunction(() => location.pathname === '/styles/color/' && document.querySelector('#color-tokens'));
    // An anchor on a new page scrolls after its content exists.
    await go(reactGuide + '#events');
    await page.waitForFunction(() => (document.getElementById('events')?.getBoundingClientRect().top ?? Infinity) < 200);
    await go('/components/button/');
    assert.equal(await page.locator('html').getAttribute('data-framework'), 'vue');
    const listenersBefore = await listenerCount(page);
    for (let i = 0; i < 10; i++) await go(i % 2 ? '/components/button/' : '/core/frameworks/');
    assert.deepEqual(await listenerCount(page), listenersBefore, 'window/document listeners do not accumulate across ten visits');
    const counters = await page.evaluate(() => (window as any).visits.at(-1).initializations);
    assert.equal(counters['site-content'], await page.evaluate(() => (window as any).visits.length + 1), 'one site init per navigation');
    assert.equal(counters.playground, counters['playground-material'], 'panel and preview each initialize once');
    await go('/');
    await go('/components/button/');
    // The modal rail borrows the same drawer, and must release the background before
    // the content swap. Search and the lazy theme menu close on navigation as well.
    await page.setViewportSize({ width: 700, height: 900 });
    await page.locator('#site-nav-open').click();
    await page.locator('#site-nav-dialog[open]').waitFor();
    await go('/styles/color/');
    assert.equal(await page.locator('#site-nav-dialog').getAttribute('open'), null);
    assert.equal(await page.locator('#site-primary-rail').getAttribute('inert'), null);
    await go('/components/');
    // Below 840px the section list opens with the rail, from the navigation button.
    await page.locator('#site-nav-open').click();
    await page.getByRole('navigation', { name: 'Component list', exact: true }).getByRole('button', { name: 'Buttons', exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#site-nav-dialog[open]').waitFor({ state: 'detached' });
    await page.setViewportSize({ width: 1700, height: 900 });
    await page.locator('#search-trigger').click();
    await page.locator('#search-dialog[open]').waitFor();
    await go('/components/button/');
    assert.equal(await page.locator('#search-dialog').getAttribute('open'), null);
    await page.locator('#theme-picker').click();
    await page.waitForFunction(() => document.getElementById('theme-picker')?.getAttribute('aria-expanded') === 'true');
    await go('/core/frameworks/');
    assert.equal(await page.locator('#theme-picker').getAttribute('aria-expanded'), 'false');
    // Modifier clicks remain browser-owned and never produce a swap in this document.
    const beforeModifier = await page.evaluate(() => (window as any).visits.length);
    const popup = context.waitForEvent('page');
    await page.locator('#site-primary-rail a[href="/core/"]').click({ modifiers: ['ControlOrMeta'] });
    const opened = await popup; await opened.waitForLoadState(); await opened.close();
    assert.equal(await page.evaluate(() => (window as any).visits.length), beforeModifier);
    assert.deepEqual(errors, [], `${fallback ? 'fallback' : 'Navigation API'} console errors`);
    await context.close();
  }
  // Browser-owned exits: fetch failures, unsuitable responses, differing shells,
  // explicit full loads and timeout all replace the document instead of leaving a
  // half-initialized route. Exercise both interception implementations.
  for (const fallback of [false, true]) {
    const exits = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    if (fallback) await exits.addInitScript(() => Object.defineProperty(window, 'navigation', { value: undefined }));
    const exit = await exits.newPage();
    for (const kind of ['non-html', 'error', 'timeout', 'full-load', 'shell', 'mismatched-shell']) {
      console.log(`  ${fallback ? 'click fallback' : 'Navigation API'} exit: ${kind}`);
      await exit.goto(href('/components/button/'));
      await settled(exit);
      await exit.evaluate(() => { (window as any).documentToken = 'same document'; });
      const path = kind === 'shell' ? '/preview/button/' : `/core/?navigation-fixture=${kind}`;
      let fetches = 0;
      await exit.route(href(path), async route => {
        if (route.request().resourceType() !== 'fetch') { await route.continue(); return; }
        ++fetches;
        if (kind === 'error') { await route.abort('failed'); return; }
        if (kind === 'timeout') { await new Promise(resolve => setTimeout(resolve, 3400)); await route.fulfill({ body: 'late', contentType: 'text/plain' }).catch(() => {}); return; }
        if (kind === 'mismatched-shell') { await route.fulfill({ body: '<!doctype html><html><head><title>Other layout</title></head><body>Different layout</body></html>', contentType: 'text/html' }); return; }
        if (kind === 'non-html') { await route.fulfill({ body: 'Not HTML', contentType: 'text/plain' }); return; }
        await route.continue();
      });
      await exit.evaluate(({ path, kind }) => {
        const link = document.createElement('a'); link.href = path;
        if (kind === 'full-load') link.dataset.fullLoad = '';
        document.body.append(link); link.click();
      }, { path, kind });
      await exit.waitForFunction(() => !(window as any).documentToken);
      assert.equal(new URL(exit.url()).pathname, new URL(path, server.url).pathname, `${kind}: full-load destination`);
      assert.equal(fetches, kind === 'full-load' || kind === 'shell' ? 0 : 1, `${kind}: expected fetch path`);
      await exit.waitForLoadState('load');
      await exit.goBack();
      await exit.waitForURL(href('/components/button/'));
      await exit.waitForFunction(() => document.querySelector('#content h1')?.textContent === 'Buttons').catch(async error => {
        console.error('Back destination:', fallback, kind, exit.url(), await exit.locator('h1').allTextContents());
        throw error;
      });
      // The page's own title, not the one of an example's app bar (`part="headline"`).
      await exit.locator('#content h1:not([part])').waitFor({ state: 'visible' });
      assert.equal(await exit.locator('#content h1:not([part])').evaluate(node => !!node.closest('[inert], [aria-hidden="true"]')), false, `${kind}: restored heading is accessible`);
      assert.equal(new URL(exit.url()).pathname, '/components/button/', `${kind}: Back returns to the page left behind`);
      await exit.unrouteAll({ behavior: 'wait' });
    }
    await exits.close();
  }
  // Seed the browser's HTTP cache with the old permanent redirects, then change
  // what the same origin serves. A cache hit must still arrive at the new guide.
  const legacyFrameworks = [
    ['vanilla', 'vanilla', 'factory', 'listen-to-events'],
    ['web-components', 'html', 'web-components', 'events'],
    ['react', 'react', 'react', 'events'],
    ['vue', 'vue', 'vue', 'events'],
    ['svelte', 'svelte', 'svelte', 'events'],
    ['solid', 'solid', 'solid', 'events'],
  ] as const;
  const aliases = new Map(legacyFrameworks.flatMap(([slug, id, route, heading]) =>
    [`/docs/${slug}/`, `/docs/components/${slug}/`].map(path => [path, { id, route, heading }] as const)));
  for (const modernFirst of [true, false]) {
    const requests = new Map<string, number>();
    let old = true;
    const cacheSite = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch(request) {
      const current = new URL(request.url);
      const alias = aliases.get(current.pathname);
      if (alias) {
        requests.set(current.pathname, (requests.get(current.pathname) ?? 0) + 1);
        if (old) return new Response(null, { status: 301, headers: { Location: `/docs/frameworks/?framework=${alias.id}` } });
      }
      if (old && current.pathname === '/docs/frameworks/') {
        return new Response('<!doctype html><title>Previous Frameworks page</title>', {
          headers: { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' },
        });
      }
      return handleRequest(request);
    } });
    const cached = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    try {
      const page = await cached.newPage();
      const visit = (path: string) => page.goto(new URL(path, cacheSite.url).href);
      for (const [path, { id }] of aliases) {
        await visit(path);
        assert.equal(new URL(page.url()).search, `?framework=${id}`);
      }
      old = false;
      await page.evaluate(() => localStorage.setItem('md3-example-framework', 'solid'));
      for (const [path, { id, route, heading }] of aliases) {
        const canonical = `${['factory', 'web-components'].includes(route) ? '/core/architecture/' : '/core/frameworks/'}${route}/`;
        const anchor = modernFirst ? heading : `${id}-${heading}`;
        if (modernFirst) await visit(canonical);
        await visit(path + '#' + anchor);
        await page.waitForURL(new URL(canonical + '#' + heading, cacheSite.url).href);
        const headingLocator = page.locator(`#content h2[id="${heading}"]`);
        await headingLocator.waitFor();
        await page.waitForFunction(id => {
          const heading = document.getElementById(id)?.getBoundingClientRect();
          return heading && heading.top >= 0 && heading.top < 200;
        }, heading);
        assert.equal(requests.get(path), 1, `${path}: the browser reused the old permanent redirect`);
        assert.equal(await page.evaluate(() => localStorage.getItem('md3-example-framework')), 'solid');
        if (!modernFirst) await visit(canonical);
      }
      for (const [path, landing] of [
        ['/docs/frameworks/?framework=react&source=bookmark#react-events', reactGuide + '?source=bookmark#events'],
        ['/docs/frameworks/#react-events', reactGuide + '#events'],
        ['/docs/theming/#dark-mode', '/styles/custom-properties/#dark-mode'],
        // Theming is Styles' Custom properties, the framework guides are Core's (2026-12-23): the old addresses land there.
        ['/core/theming/#dark-mode', '/styles/custom-properties/#dark-mode'],
        ['/styles/theming/#dark-mode', '/styles/custom-properties/#dark-mode'],
        ['/get-started/frameworks/?framework=react&source=bookmark#react-events', reactGuide + '?source=bookmark#events'],
        ['/get-started/frameworks/?framework=react#events', reactGuide + '#events'],
        ['/get-started/frameworks/#react-events', reactGuide + '#events'],
        ['/get-started/frameworks/#events', '/core/frameworks/solid/#events'],
        ['/get-started/frameworks/?framework=vanilla', '/core/architecture/factory/'],
      ] as const) {
        await visit(path);
        await page.waitForURL(new URL(landing, cacheSite.url).href);
      }
      // Frameworks is a Core group since 2026-12-23: reach its page by a link, in the page.
      await visit('/core/');
      await page.locator('.navigation-announcement').waitFor({ state: 'attached' });
      await page.evaluate(() => { const link = document.createElement('a'); link.href = '/core/frameworks/'; document.body.append(link); link.click(); link.remove(); });
      await page.locator('h1#frameworks').waitFor();
      await page.evaluate(() => { location.hash = 'react-events'; });
      await page.waitForURL(new URL(reactGuide + '#events', cacheSite.url).href);
      await page.locator('#content h2#events').waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem('md3-example-framework')), 'solid');
    } finally { await cached.close(); cacheSite.stop(true); }
  }
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  const plain = await nojs.newPage();
  // The original five no-script routes, plus the overview and its three guides.
  const noScriptPaths = ['/components/button/', '/core/frameworks/', reactGuide, '/styles/color/', '/styles/shape/', '/styles/typography/', '/get-started/', '/why/', '/get-started/installation/', '/get-started/upgrading/'];
  for (const path of noScriptPaths) {
    await plain.goto(href(path));
    assert.ok(await plain.locator('#content h1:not([part])').textContent(), `${path}: complete server page with JS off`);
    await plain.locator('#site-primary-rail a[href="/core/"]').click();
    assert.equal(new URL(plain.url()).pathname, '/core/');
  }
  await nojs.close();
  // Capture with motion enabled: before, immediately after click, and settled.
  const captureContext = await browser.newContext({ viewport: { width: 1700, height: 900 }, recordVideo: { dir: output }, reducedMotion: 'no-preference' });
  await captureContext.addInitScript(() => {
    // A page change fades the content (src/client/site/client-navigation.ts); only a closing modal
    // drawer uses a document view transition. Count any that start.
    (window as any).viewTransitions = 0;
    if (!document.startViewTransition) return;
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = update => { (window as any).viewTransitions++; return start(update); };
  });
  const capture = await captureContext.newPage();
  await capture.goto(href('/components/button/')); await settled(capture);
  await capture.screenshot({ path: resolve(output, '01-before.png') });
  const liveDrawer = await capture.locator(RAIL_DRAWER).elementHandle();
  await capture.locator(RAIL_DRAWER).getByRole('link', { name: 'Icon buttons', exact: true }).click();
  await capture.screenshot({ path: resolve(output, '02-click.png') });
  await capture.waitForFunction(() => location.pathname === '/components/icon-button/' && document.querySelector('h1')?.textContent === 'Icon buttons');
  await settled(capture);
  await capture.waitForFunction(() => !document.getAnimations().some(animation => animation.playState === 'running'));
  assert.equal(await capture.evaluate(() => (window as any).viewTransitions), 0, 'a page change fades the content, without a document view transition');
  assert.equal(await liveDrawer!.evaluate((node, selector) => node === document.querySelector(selector), RAIL_DRAWER), true, 'the drawer stays live through the page change');
  await capture.screenshot({ path: resolve(output, '03-swapped.png') });
  const video = capture.video()!; await captureContext.close();
  await video.saveAs(resolve(output, 'drawer-navigation.webm'));
  const bytes = (await stat(resolve(import.meta.dir, '../dist/site.js'))).size;
  await writeFile(resolve(output, 'result.txt'), `site.js entry bytes: ${bytes}\n`);
  console.log('Client navigation browser checks passed (Navigation API, click fallback, history, widgets, SSR, JS off, listeners, modifier clicks).');
} finally { await browser.close(); server.stop(true); }
