import { releaseSiteUrl } from '../../shared/release-site';
// The home hero's release switch: a floating toolbar on the art, one button per release (the owner, 2026-12-09).
// The site's own release is marked data-current; the other opens the same page on its site.
// Get started still uses the chip set, so that page keeps its change handler.
import 'material/elements/css/chips';
import { defineChips } from 'material/elements';
import { registerPage } from '../page-lifecycle';
// The owner's exception (2026-12-09): the toolbar hugs its XS buttons. The page's inline script covers a full load;
// a client navigation lands here, so the same style is kept in the toolbar's shadow root from the mount on.
const EVEN = '.mtrl-toolbar__bar{min-height:0!important;padding:6px!important;transition:none!important}';
const EVEN_BUTTON = '.mtrl-button--icon{padding-inline:12px!important}';
const evenToolbar = (toolbar: Element | null, css = EVEN) => {
  const root = toolbar?.shadowRoot as (ShadowRoot & { __even?: boolean }) | null | undefined;
  if (!root || root.__even) return;
  root.__even = true;
  const add = () => { if (!root.querySelector('style[data-even]')) { const s = document.createElement('style'); s.setAttribute('data-even', ''); s.textContent = css; root.append(s); } };
  add();
  new MutationObserver(add).observe(root, { childList: true });
};
registerPage('home-release', (content, life) => {
  const chips = content.querySelector<HTMLElement & { value: unknown }>('m-chips.hero__release');
  if (chips) {
    defineChips();
    const root = document.documentElement;
    const current = chips.dataset.siteRelease === 'next' ? 'next' : 'latest';
    chips.value = current;
    root.dataset.release = current;
    life.events(chips).addEventListener('change', event => {
      const value = (event as CustomEvent<{ value?: unknown }>).detail?.value ?? chips.value;
      const release = String(Array.isArray(value) ? value[0] ?? '' : value ?? '');
      if (!release) return;
      chips.value = current;
      if ((release !== 'latest' && release !== 'next') || release === current) return;
      location.assign(releaseSiteUrl(release, location.href));
    });
    return;
  }
  const bar = content.querySelector<HTMLElement>('.hero__release');
  if (!bar) return;
  evenToolbar(bar.querySelector('m-toolbar'));
  // Text and tonal XS buttons with an icon get the same 12px padding, so a button keeps its width when it is the current one.
  for (const button of bar.querySelectorAll('m-button')) evenToolbar(button, EVEN_BUTTON);
  life.events(bar).addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-release]') : null;
    if (!button || button.hasAttribute('data-current')) return;
    const release = button.dataset.release;
    if (release === 'latest' || release === 'next') location.assign(releaseSiteUrl(release, location.href));
  });
});
