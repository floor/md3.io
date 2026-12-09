import { releaseSiteUrl } from '../shared/release-site';
// The home hero's release switch: a floating toolbar on the art, one button per release (the owner, 2026-12-09).
// The site's own release is marked data-current; the other opens the same page on its site.
// Get started still uses the chip set, so that page keeps its change handler.
import 'material/elements/css/chips';
import { defineChips } from 'material/elements';
import { registerPage } from './page-lifecycle';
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
  life.events(bar).addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-release]') : null;
    if (!button || button.hasAttribute('data-current')) return;
    const release = button.dataset.release;
    if (release === 'latest' || release === 'next') location.assign(releaseSiteUrl(release, location.href));
  });
});
