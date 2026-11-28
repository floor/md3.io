import { containsFocus, currentFocus, initSiteNavigation } from './site-navigation';
import { copyText } from './site';
import { registerPage, mountPage } from './page-lifecycle';
import { drawWaves } from './hero-waves';
import { createNavigationTabs, type NavigationTabsComponent } from './components/navigation-tabs';
import { symbols } from '../shared/icons';
import { mountSuccessColor } from './success-color';
import createIconButton from 'material/components/icon-button';
import createMenu from 'material/components/menu';
const tabComponents = new WeakMap<HTMLElement, NavigationTabsComponent>();
registerPage('site-content', (content, life) => {
  const root = document.documentElement;
  initSiteNavigation(content, life);
  // The overview heroes' art tile: a fresh drawing in the theme's colours on each visit.
  for (const tile of content.querySelectorAll<HTMLElement>('.page-hero__art')) drawWaves(tile);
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
  // A component's hero scene keeps its overview card's layout (420px wide, the frames drawn
  // for it) and is scaled whole to fill its tile exactly: CSS cannot divide the tile's
  // width by 420px, so its size is read here.
  const SCENE_WIDTH = 420;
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
    const tocHidden = matchMedia('(width < 1200px)');
    life.events(tocHidden).addEventListener('change', () => {
      const focused = currentFocus();
      if (!tocHidden.matches || !(focused instanceof HTMLAnchorElement) || !docToc.contains(focused)) return;
      const id = focused.getAttribute('href')?.slice(1) ?? '';
      const target = document.getElementById(id) ?? document.getElementById('content');
      if (target && !target.hasAttribute('tabindex')) target.tabIndex = -1;
      target?.focus();
    });

    // The section being read is marked in the list: the last heading that has
    // reached the top fifth of the window, or the last one at the page's end.
    const links = [...docToc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
    let frame = 0;
    const markCurrent = () => {
      frame = 0;
      const shown = links.filter(link => link.getClientRects().length);
      const line = innerHeight / 5;
      let current: HTMLAnchorElement | undefined = shown[0];
      for (const link of shown) {
        const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)));
        if (heading && heading.getBoundingClientRect().top <= line) current = link;
      }
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) current = shown.at(-1);
      for (const link of links) {
        if (link === current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    };
    const schedule = () => { frame ||= requestAnimationFrame(markCurrent); };
    life.events(window).addEventListener('scroll', schedule, { passive: true });
    life.events(window).addEventListener('resize', schedule);
    life.add(() => cancelAnimationFrame(frame));
    // A framework switch changes which headings are shown.
    const observer = new MutationObserver(schedule);
    observer.observe(root, { attributes: true, attributeFilter: ['data-framework'] });
    life.add(() => observer.disconnect());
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

  // The package manager of the `install` blocks: one choice for every block, remembered.
  const managerOptions = [...content.querySelectorAll<HTMLButtonElement>('.doc-install__option')];
  function showManager(manager: string) {
    root.dataset.packageManager = manager;
    for (const option of managerOptions) option.setAttribute('aria-pressed', String(option.dataset.packageManager === manager));
  }
  if (managerOptions.length) showManager(root.dataset.packageManager ?? 'bun');
  for (const option of managerOptions) {
    life.events(option).addEventListener('click', () => {
      showManager(option.dataset.packageManager!);
      try { localStorage.setItem('md3-package-manager', option.dataset.packageManager!); } catch { /* Storage may be unavailable. */ }
    });
  }

  // Every code block has a copy button (the owner, 2026-11-28): it copies the block's text and acknowledges with a
  // check in the success colour, or an error, for a moment. The install blocks keep their own Copy.
  const codeBlocks = content.querySelectorAll<HTMLPreElement>('.md pre:not(.doc-install__command)');
  if (codeBlocks.length) mountSuccessColor(life);
  for (const pre of codeBlocks) {
    if (pre.parentElement?.classList.contains('code-block')) continue;
    const block = document.createElement('div');
    block.className = pre.classList.contains('property-code') ? 'code-block property-code-block' : 'code-block';
    // A hidden block (a property's code, shown by its button) hides with its copy button.
    if (pre.hidden) { block.hidden = true; pre.hidden = false; block.id = pre.id; pre.removeAttribute('id'); }
    pre.before(block);
    block.append(pre);
    // Material's standard icon button, its ripple and state layer included.
    const button = createIconButton({ icon: symbols.contentCopy, ariaLabel: 'Copy code', variant: 'standard', class: 'code-block__copy' });
    const copy = button.element;
    block.append(copy);
    life.add(() => button.destroy());
    let reset: ReturnType<typeof setTimeout> | undefined;
    life.events(copy).addEventListener('click', async () => {
      const ok = await copyText(pre.textContent ?? '');
      button.icon.setIcon(ok ? symbols.check : symbols.close);
      copy.dataset.state = ok ? 'copied' : 'failed';
      copy.setAttribute('aria-label', ok ? 'Copied' : 'Copy failed');
      clearTimeout(reset);
      reset = life.timeout(() => {
        button.icon.setIcon(symbols.contentCopy);
        delete copy.dataset.state;
        copy.setAttribute('aria-label', 'Copy code');
      }, 1600);
    });
  }

  // A property block's icon buttons (component-properties.ts): the top left one opens its value again (a dialog,
  // which listens for md3-open), the top right one reveals the value's code.
  for (const tool of content.querySelectorAll<HTMLButtonElement>('button.property-tool')) {
    const icon = symbols[tool.dataset.icon as keyof typeof symbols] ?? '';
    const isCode = tool.classList.contains('property-tool--code');
    const isMode = tool.classList.contains('property-tool--mode');
    // The open button starts off: its dialog shows open (catalog/dialog.ts turns it on once it closes).
    const button = createIconButton({ icon, ariaLabel: tool.getAttribute('aria-label') ?? '', variant: 'standard', toggle: isCode, class: tool.className, disabled: tool.disabled });
    if (isCode) { button.element.setAttribute('aria-controls', tool.getAttribute('aria-controls') ?? ''); button.element.setAttribute('aria-expanded', 'false'); }
    tool.replaceWith(button.element);
    life.add(() => button.destroy());
    const block = button.element.closest<HTMLElement>('.property-stage');
    // The block's mode: the page's until switched, then the other one, on the page's theme (the theme sheets'
    // selectors are attributes, so material's colours follow on the block alone).
    const pageMode = () => (root.dataset.themeMode === 'dark' ? 'dark' : 'light');
    const blockMode = () => (block?.dataset.themeMode ?? pageMode());
    const showMode = () => {
      const dark = blockMode() === 'dark';
      button.icon.setIcon(dark ? symbols.lightMode : symbols.bedtime);
      button.element.setAttribute('aria-label', `Show this block in ${dark ? 'light' : 'dark'} mode`);
    };
    if (isMode) {
      showMode();
      const follow = new MutationObserver(() => {
        if (block?.dataset.themeMode) block.dataset.theme = root.dataset.theme ?? '';
        showMode();
      });
      follow.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-theme-mode'] });
      life.add(() => follow.disconnect());
    }
    life.events(button.element).addEventListener('click', () => {
      if (isMode && block) {
        const next = blockMode() === 'dark' ? 'light' : 'dark';
        if (next === pageMode()) { delete block.dataset.themeMode; delete block.dataset.theme; }
        else { block.dataset.themeMode = next; block.dataset.theme = root.dataset.theme ?? ''; }
        showMode();
        return;
      }
      if (!isCode) { block?.querySelector('.property-surface')?.dispatchEvent(new CustomEvent('md3-open')); return; }
      const code = document.getElementById(button.element.getAttribute('aria-controls') ?? '');
      if (!code) return;
      // The code takes the value's place, in a block that keeps its height.
      if (block) block.style.height = code.hidden ? `${block.getBoundingClientRect().height}px` : '';
      code.hidden = !code.hidden;
      block?.classList.toggle('is-code', !code.hidden);
      // The code follows the site's mode: the block's own mode waits until the value is back.
      if (block && !code.hidden && block.dataset.themeMode) {
        block.dataset.ownMode = block.dataset.themeMode;
        delete block.dataset.themeMode; delete block.dataset.theme;
      } else if (block && code.hidden && block.dataset.ownMode) {
        block.dataset.themeMode = block.dataset.ownMode; block.dataset.theme = root.dataset.theme ?? '';
        delete block.dataset.ownMode;
      }
      button.element.setAttribute('aria-expanded', String(!code.hidden));
      button.element.setAttribute('aria-label', code.hidden ? 'Show the code' : 'Hide the code');
    });
  }

  // A code view's framework button (component-properties.ts): its icon the site framework's logo, a menu of the
  // frameworks with their logos and names. The choice is the site's (:root[data-framework], saved as the
  // documentation's chips save it), so every code view follows.
  for (const tool of content.querySelectorAll<HTMLButtonElement>('button.property-tool--framework')) {
    const logos = new Map([...tool.parentElement!.querySelectorAll<HTMLElement>('.property-frameworks > [data-framework]')]
      .map(logo => [logo.dataset.framework!, { label: logo.dataset.label!, svg: logo.innerHTML }]));
    const current = () => (logos.has(root.dataset.framework ?? '') ? root.dataset.framework! : 'vanilla');
    const button = createIconButton({ icon: logos.get(current())?.svg ?? '', ariaLabel: 'Framework', variant: 'standard', class: tool.className });
    button.element.setAttribute('aria-haspopup', 'menu');
    tool.replaceWith(button.element);
    const menu = createMenu({ opener: button.element, items: [...logos].map(([id, { label, svg }]) => ({ id, text: label, icon: svg })), position: 'bottom-end' } as never);
    const show = () => {
      const id = current();
      button.icon.setIcon(logos.get(id)?.svg ?? '');
      button.element.setAttribute('aria-label', `Framework: ${logos.get(id)?.label ?? id}`);
      menu.setSelected?.(id);
    };
    show();
    menu.on?.('select', (event: { itemId?: string; item?: { id?: string } }) => {
      const id = event?.itemId ?? event?.item?.id;
      if (!id) return;
      root.dataset.framework = id;
      try { localStorage.setItem('md3-example-framework', id); } catch { /* Storage may be unavailable. */ }
    });
    const follow = new MutationObserver(show);
    follow.observe(root, { attributes: true, attributeFilter: ['data-framework'] });
    life.add(() => { follow.disconnect(); menu.destroy(); button.destroy(); });
  }

  // Copy the command shown for the reader's package manager.
  for (const copy of content.querySelectorAll<HTMLButtonElement>('.doc-install__copy')) {
    life.events(copy).addEventListener('click', async () => {
      const shown = [...copy.closest('.doc-install')!.querySelectorAll<HTMLElement>('.doc-install__command')].find(command => getComputedStyle(command).display !== 'none');
      copy.textContent = shown && await copyText(shown.textContent!.trim()) ? 'Copied' : 'Copy failed';
      life.timeout(() => { copy.textContent = 'Copy'; }, 1600);
    });
  }

  if (content.querySelector('.docs-frameworks')) void import('./docs-frameworks').then(() => { if (life.active) mountPage('docs-frameworks'); });
});
