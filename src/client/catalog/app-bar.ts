// The app bar card: <m-app-bar>, with <m-icon-button> from that card's module.
import 'material/elements/css/top-app-bar';
import 'material/elements/css/list';
import { defineList, defineAppBar } from 'material/elements';
import { define as defineIconButtonCard } from './icon-button';
import { anatomy } from './anatomy';

const wired = new WeakSet<HTMLElement>();

export const define = (visual?: Element): void | (() => void) => {
  defineIconButtonCard();
  // The phones' library (component-properties.ts).
  defineList();
  defineAppBar();
  if (visual?.querySelector('m-scaffold')) void import('./scaffold').then(scene => scene.define());
  // The article's photos.
  if (visual?.querySelector('m-carousel')) void import('./carousel').then(scene => scene.define());
  // The demo's headline is not the page's title: material renders it as an <h1>, which
  // would give the overview a second page heading (the site's own bar does the same, site.ts).
  // Again a frame later: upgrading a server-rendered bar rebuilds its headline.
  const demote = () => {
    for (const bar of document.querySelectorAll('.catalog-visual m-app-bar')) {
      bar.shadowRoot?.querySelector('h1')?.setAttribute('role', 'presentation');
    }
  };
  demote();
  requestAnimationFrame(demote);
  // A property section's "on scroll" phone starts with its list scrolled, so the bar shows its scrolled state.
  // The page's app bar figures, wherever they stand (an Overview's playgrounds, its header, At a glance), not
  // only the visual the module was given.
  // Each list once, though every visual on the page calls this.
  const lists = [...document.querySelectorAll<HTMLElement>('.catalog-visual--app-bar :is(.property-top__list, .property-app__scroller)')].filter(list => !wired.has(list));
  for (const list of lists) { wired.add(list); if (list.matches('[data-start-scroll]')) requestAnimationFrame(() => list.scrollTo(0, 120)); }
  // The phone's status bar takes the bar's colour once its list scrolls, as on a device, edge to edge.
  const tint = (list: HTMLElement) => list.closest('.property-top__screen, .property-app--barred')?.classList.toggle('is-scrolled', list.scrollTop > 0);
  const onScroll = (event: Event) => tint(event.currentTarget as HTMLElement);
  for (const list of lists) { list.addEventListener('scroll', onScroll, { passive: true }); tint(list); }
  const cleanup = visual ? anatomy(visual) : undefined;
  return () => { for (const list of lists) wired.delete(list); for (const list of lists) list.removeEventListener('scroll', onScroll); cleanup?.(); };
};
