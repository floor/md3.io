import { cameraView, placeStage } from '../../shared/device-stage';
import { containsFocus, currentFocus, initSiteNavigation } from './site-navigation';
import { copyText } from '../site';
import { registerPage, mountPage } from '../page-lifecycle';
import { livePattern } from '../patterns/draw';
import { createNavigationTabs, type NavigationTabsComponent } from './navigation-tabs/index';
import { symbols } from '../../shared/icons';
import { SCENE_WIDTH } from '../../shared/hero-scene';
import { mountSuccessColor } from './success-color';
import { createCodeCopy } from './code-copy/index';
import { rootFramework } from '../playground/adapters';
const tabComponents = new WeakMap<HTMLElement, NavigationTabsComponent>();
const playgrounds = new WeakMap<HTMLElement, { destroy(): void }>();
registerPage('site-content', (content, life) => {
  const root = document.documentElement;
  initSiteNavigation(content, life);
  // The headers' art tiles: each its section's pattern, the same drawing on every visit (src/client/patterns/draw.ts).
  for (const tile of content.querySelectorAll<HTMLElement>('.mtrl-pattern')) life.add(livePattern(tile));
  // Previous and next are tabs too: their ripple.
  const pager = content.querySelector<HTMLElement>('.page-nav');
  if (pager) { const pagerTabs = createNavigationTabs({ element: pager }); life.add(() => pagerTabs.destroy()); }
  // A component's tab bar sticks under the header; stuck, it narrows (site.css).
  const tabBar = content.querySelector<HTMLElement>('.navigation-tabs');
  if (tabBar) {
    // A tab switch keeps the bar (client-navigation), so its component, and a ripple still spreading, stay;
    // it goes once the bar has left the page.
    const navigationTabs = tabComponents.get(tabBar) ?? createNavigationTabs({ element: tabBar });
    tabComponents.set(tabBar, navigationTabs);
    life.add(() => requestAnimationFrame(() => { if (!tabBar.isConnected) { navigationTabs.destroy(); tabComponents.delete(tabBar); } }));
    let frame = 0;
    const mark = () => {
      frame = 0;
      const top = parseFloat(getComputedStyle(tabBar).top) || 0;
      // It narrows only once the page scrolls on past the point where it sticks (the owner, 2026-11-27): a tab
      // switch that lands the bar there (client-navigation's keepTabs) leaves it full width.
      const hero = content.querySelector<HTMLElement>('.component-hero');
      const stuck = hero ? hero.getBoundingClientRect().bottom + 8 < top - 1 : tabBar.getBoundingClientRect().top <= top + 0.5 && scrollY > 0;
      tabBar.toggleAttribute('data-stuck', stuck);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(mark); };
    life.events(window).addEventListener('scroll', schedule, { passive: true });
    life.events(window).addEventListener('resize', schedule, { passive: true });
    life.add(() => cancelAnimationFrame(frame));
    mark();
  }
  // An old link to a component's accessibility notes (/docs/components/<slug>/#accessibility,
  // redirected to Develop with its anchor) goes on to the Accessibility tab.
  const developTab = /^\/components\/([a-z-]+)\/develop\/$/.exec(location.pathname);
  if (developTab && location.hash === '#accessibility' && !document.getElementById('accessibility')) location.replace(`/components/${developTab[1]}/accessibility/`);
  // A component's hero scene keeps its overview card's layout (SCENE_WIDTH wide, the frames
  // drawn for it) and is scaled whole to fill its tile exactly: CSS cannot divide the tile's
  // width by SCENE_WIDTH, so its size is read here (paired with heroSceneFitScript in
  // server.ts, which runs the same calculation at parse time before module scripts load).
  const stages = content.querySelectorAll<HTMLElement>('.component-hero__visual');
  if (stages.length) {
    const fit = (stage: HTMLElement) => {
      const { width, height } = stage.getBoundingClientRect();
      if (!width || !height) return;
      const base = Math.min(SCENE_WIDTH, width);
      const scale = width / base;
      stage.style.setProperty('--scene-width', `${base}px`);
      stage.style.setProperty('--scene-height', `${height / scale}px`);
      stage.style.setProperty('--scene-scale', String(scale));
    };
    const resize = life.observer(new ResizeObserver(entries => { for (const entry of entries) fit(entry.target as HTMLElement); }));
    for (const stage of stages) { fit(stage); resize.observe(stage); }
  }
  const docToc = content.querySelector('.doc-toc');
  if (docToc) {
    // First in the markup for the first paint, drawn last in its row (styles/site.css), and reached last through its
    // row's reading-flow. Without reading-flow (Firefox and Safari, 2026-12) it moves to the end of its row once drawn:
    // nothing moves on screen, and the keyboard and screen readers reach the content first.
    if (!CSS.supports('reading-flow', 'grid-order')) docToc.parentElement?.append(docToc);
    const links = [...docToc.querySelectorAll<HTMLAnchorElement>('a')];
    const targetOf = (link: HTMLAnchorElement) => link.hasAttribute('data-page-top')
      ? content.querySelector<HTMLElement>('h1') : document.getElementById(decodeURIComponent(link.hash.slice(1)));
    const tocHidden = matchMedia('(width < 1200px)');
    life.events(tocHidden).addEventListener('change', () => {
      const focused = currentFocus();
      if (!tocHidden.matches || !(focused instanceof HTMLAnchorElement) || !docToc.contains(focused)) return;
      const target = targetOf(focused);
      if (target) {
        if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
        target.dataset.landed = '';
        target.focus({ preventScroll: true });
      }
    });

    let frame = 0;
    let clicked: HTMLAnchorElement | undefined;
    let readerUntil = 0;
    let lastScroll = scrollY;
    const markCurrent = () => {
      frame = 0;
      const shown = links.filter(link => link.getClientRects().length);
      let current: HTMLAnchorElement | undefined = shown[0];
      // Each heading's own margin is its landing line, including the different margins in Docs.
      for (const link of shown.slice(1)) {
        const heading = targetOf(link);
        if (heading?.getClientRects().length && heading.getBoundingClientRect().top <= (parseFloat(getComputedStyle(heading).scrollMarginTop) || 0) + 2) current = link;
      }
      if (scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2) current = shown.at(-1);
      // A bottom-clamped destination can never reach its margin. Keep the entry the reader chose
      // until the reader actually scrolls; the landing itself and layout shifts do not release it.
      if (clicked && shown.includes(clicked)) current = clicked;
      for (const link of links) {
        if (link === current) { if (!link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'location'); }
        else link.removeAttribute('aria-current');
      }
    };
    const schedule = () => { frame ||= requestAnimationFrame(markCurrent); };
    life.events(docToc).addEventListener('click', event => {
      const mouse = event as MouseEvent;
      if (mouse.button !== 0 || mouse.metaKey || mouse.ctrlKey || mouse.altKey || mouse.shiftKey) return;
      const link = (event.target as Element).closest<HTMLAnchorElement>('a');
      if (!link || !links.includes(link)) return;
      clicked = link;
      readerUntil = 0;
      schedule();
    });
    const readerIntent = () => { readerUntil = performance.now() + 500; };
    for (const type of ['wheel', 'touchmove']) life.events(window).addEventListener(type, readerIntent, { passive: true });
    life.events(window).addEventListener('pointerdown', event => {
      // Prose and control clicks may resize the page; only a scrollbar press means scrolling.
      if (event.target === root && event.clientX >= root.clientWidth) readerUntil = Infinity;
    });
    life.events(window).addEventListener('pointerup', () => { if (readerUntil === Infinity) readerIntent(); });
    life.events(window).addEventListener('keydown', event => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) readerIntent();
    });
    life.events(window).addEventListener('scroll', () => {
      if (performance.now() <= readerUntil && scrollY !== lastScroll) clicked = undefined;
      lastScroll = scrollY;
      schedule();
    }, { passive: true });
    life.events(window).addEventListener('popstate', () => {
      // Fragment clicks also emit popstate. Only a different history destination releases the choice.
      if (clicked?.hash !== location.hash) clicked = undefined;
      schedule();
    });
    life.events(window).addEventListener('resize', schedule);
    life.add(() => cancelAnimationFrame(frame));
    // Framework changes and figures taking their final size change which heading has reached its margin.
    const observer = life.observer(new MutationObserver(schedule));
    observer.observe(root, { attributes: true, attributeFilter: ['data-framework'] });
    life.observer(new ResizeObserver(schedule)).observe(content);
    markCurrent();
  }

  const componentList = content.querySelector<HTMLElement>('.component-list-layout--detail .component-list');
  if (componentList) {
    const detail = componentList.closest('.component-list-layout--detail');
    const drawer = componentList.querySelector('m-drawer');
    const expanded = matchMedia('(min-width: 840px)');
    const keepCurrentComponentInView = () => {
      if (!expanded.matches) return;
      const current = drawer?.shadowRoot?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!current?.getClientRects().length) return;
      const pane = componentList.getBoundingClientRect();
      const row = current.getBoundingClientRect();
      if (row.top < pane.top || row.bottom > pane.bottom) {
        componentList.scrollTop += row.top - pane.top - (pane.height - row.height) / 2;
      }
    };
    life.events(expanded).addEventListener('change', () => {
      if (expanded.matches) keepCurrentComponentInView();
      else if (containsFocus(componentList, currentFocus())) {
        detail?.querySelector<HTMLElement>('.component-list-up')?.focus({ preventScroll: true });
      }
    });
    keepCurrentComponentInView();
    // The lazy drawer definition rebuilds its rows after this page initializes.
    // Recheck the selected row once that upgrade has established its geometry.
    void customElements.whenDefined('m-drawer').then(() => {
      if (life.active) keepCurrentComponentInView();
    });
  }

  // The package manager of the `install` blocks: one choice for every block, remembered. Each block
  // has a group per manager (content.ts); a press shows that manager's group, and the pressed group
  // goes back to its own manager, hidden.
  const managerGroups = [...content.querySelectorAll<HTMLElement & { value: unknown }>('m-button-group.doc-install__switch')];
  if (managerGroups.length) void Promise.all([import('material/elements/css/button'), import('material/elements/css/button-group'), import('material/elements')])
    .then(([, , { defineButtonGroup }]) => { if (life.active) defineButtonGroup(); });
  for (const group of managerGroups) {
    life.events(group).addEventListener('change', event => {
      const value = (event as CustomEvent<{ value?: unknown }>).detail?.value ?? group.value;
      const manager = String(Array.isArray(value) ? value[0] ?? '' : value ?? '');
      const own = group.dataset.packageManager!;
      if (!manager || manager === own) return;
      root.dataset.packageManager = manager;
      try { localStorage.setItem('md3-package-manager', manager); } catch { /* Storage may be unavailable. */ }
      group.value = own;
    });
  }

  // Every code block has a copy button (site/code-copy). The install blocks keep their own Copy; a
  // property block's code view has its own (playground).
  const codeBlocks = content.querySelectorAll<HTMLPreElement>('.md pre:not(.doc-install__command, .playground__source)');
  for (const pre of codeBlocks) {
    if (pre.parentElement?.classList.contains('code-block')) continue;
    const block = document.createElement('div');
    block.className = 'code-block';
    pre.before(block);
    block.append(pre);
    const copy = createCodeCopy({ text: () => pre.textContent ?? '', size: 'xs' });
    block.append(copy.element);
    life.add(() => copy.destroy());
  }

  // The home page's code: a small copy button at the top. The Compatible box shows one snippet of six (its tiles
  // choose), so it copies the one shown.
  for (const box of content.querySelectorAll<HTMLElement>('.shaking__code:not(.compat__snippet), .compat__code')) {
    if (box.closest('.code-block') || box.querySelector(':scope > .code-block__copy')) continue;
    let host = box;
    if (box.localName === 'pre') { host = document.createElement('div'); box.before(host); host.append(box); }
    host.classList.add('code-block', 'code-block--home');
    const shown = () => [...host.querySelectorAll<HTMLElement>('pre')].find(pre => getComputedStyle(pre).visibility !== 'hidden');
    const copy = createCodeCopy({ text: () => shown()?.textContent ?? '', size: 'xs' });
    host.append(copy.element);
    life.add(() => copy.destroy());
  }
  // The green of "copied", once for the page.
  if (content.querySelector('.code-block, .playground__source')) mountSuccessColor(life);

  // The home page's framework tiles share the site's framework choice (docs, examples, playgrounds): they show the
  // one saved, and a tile chosen is saved for every page.
  const compatRadios = [...content.querySelectorAll<HTMLInputElement>('.compat__radio')];
  if (compatRadios.length) {
    const framework = rootFramework('md3-example-framework');
    const saved = compatRadios.find(radio => radio.value === framework.get());
    if (saved) saved.checked = true;
    for (const radio of compatRadios) life.events(radio).addEventListener('change', () => { if (radio.checked) framework.set(radio.value); });
  }

  // A screen's code in every framework (a post's `tree` block): the playgrounds' framework menu on it.
  if (content.querySelector('[data-doc-code]')) void import('./code-frameworks').then(({ mountCodeFrameworks }) => { if (life.active) life.add(mountCodeFrameworks(content)); });

  // A device stage: its devices, its camera, and its window kept in the site's theme (src/client/device-stage).
  // Placed now, as the server's script places them on a load: a page the site's navigation swaps in runs none.
  for (const stage of content.querySelectorAll<HTMLElement>('[data-device-stage]:not([data-placed])')) placeStage(stage, cameraView);
  if (content.querySelector('[data-device-stage]')) void import('../device-stage').then(({ mountDeviceStages }) => { if (life.active) life.add(mountDeviceStages(content)); });

  // The Overview's property blocks (playground): their icon buttons, code view and own mode.
  const blocks = content.querySelectorAll<HTMLElement>('.playground:not(.playground--material)');
  if (blocks.length) void Promise.all([import('../playground/index'), import('./site-playground')]).then(([{ createPlayground }, { sitePlayground }]) => {
    if (!life.active) return;
    const make = (element: HTMLElement) => {
      // A tab switch keeps the header and its figure (client-navigation): its block stays too, as the tab bar's.
      const block = playgrounds.get(element) ?? createPlayground(sitePlayground(element));
      playgrounds.set(element, block);
      life.add(() => requestAnimationFrame(() => { if (!element.isConnected) { block.destroy(); playgrounds.delete(element); } }));
    };
    // A pattern gallery's blocks (145 to a page) are made as they come near the view: making them all at once, each
    // measuring its figure after its buttons went in, took seconds. Their buttons show only on hover or focus.
    const near = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) { near.unobserve(entry.target); make(entry.target as HTMLElement); }
    }, { rootMargin: '100% 0px' });
    life.add(() => near.disconnect());
    for (const element of blocks) {
      if (element.classList.contains('catalog-visual--pattern') && !playgrounds.has(element)) near.observe(element);
      else make(element);
    }
  });

  // Copy the command shown for the reader's package manager.
  for (const copy of content.querySelectorAll<HTMLButtonElement>('.doc-install__copy')) {
    life.events(copy).addEventListener('click', async () => {
      const shown = [...copy.closest('.doc-install')!.querySelectorAll<HTMLElement>('.doc-install__command')].find(command => command.getClientRects().length > 0);
      copy.textContent = shown && await copyText(shown.textContent!.trim()) ? 'Copied' : 'Copy failed';
      life.timeout(() => { copy.textContent = 'Copy'; }, 1600);
    });
  }

  if (content.querySelector('.hero__release')) void import('./home-release').then(() => { if (life.active) mountPage('home-release'); });
  if (content.querySelector('.hero__framework')) void import('./home-framework').then(() => { if (life.active) mountPage('home-framework'); });
  if (content.querySelector('.docs-frameworks')) void import('./docs-frameworks').then(() => { if (life.active) mountPage('docs-frameworks'); });
});
