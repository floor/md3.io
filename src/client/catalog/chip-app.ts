// The chips page's restaurants (src/server/chip-screens.ts): the filters chosen leave the places that fit them all, a place
// pressed opens beside the list or in its stead, and the assist chips do what can be done with it.
import { $, pressed } from './app-rows';
import { appear } from './motion';

type List = HTMLElement & { value: string | null };
type Scaffold = HTMLElement & { show?: (pane: string) => boolean; dismiss?: () => boolean; visible?: readonly string[] };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The rows a list draws in its own root, by their place. */
const drawn = (list: Element) => new Map([...(list.shadowRoot?.querySelectorAll<HTMLElement>('[data-id]') ?? [])].map(row => [row.dataset.id!, row]));
/** Changes a list's rows: those that stay glide to their new place, those that come fade in. */
const changeRows = (list: Element, change: () => void) => {
  const before = new Map([...drawn(list)].map(([name, row]) => [name, row.getBoundingClientRect().top]));
  change();
  if (still()) return;
  requestAnimationFrame(() => {
    for (const [name, row] of drawn(list)) {
      const was = before.get(name), is = row.getBoundingClientRect(), scale = is.width / row.offsetWidth || 1;
      if (was === undefined) row.animate({ opacity: [0, 1] }, { duration: 350, delay: 50, fill: 'backwards' });
      else if (Math.abs(was - is.top) > 1) row.animate({ translate: [`0 ${(was - is.top) / scale}px`, '0 0'] }, { duration: 400, easing: 'cubic-bezier(.2, 0, 0, 1)' });
    }
  });
};

/** Runs the app of a figure; returns its undo. */
export const runChipApp = (app: HTMLElement): (() => void) => {
  const stop = new AbortController(), { signal } = stop;
  void import('./app-bar').then(({ define }) => define());
  void import('./icon-button').then(({ define }) => define(app));
  const scaffold = $<Scaffold>(app, 'm-scaffold'), list = $<List>(app, '[slot="list"] m-list'), back = $(app, '[data-eats-back]');
  const filters = $<HTMLElement & { value: string[] }>(app, '[data-eats-filters]'), count = $(app, '[data-eats-count]'), done = $(app, '[data-eats-done]');
  const places = [...app.querySelectorAll<HTMLElement>('[data-place]')], nameOf = (row: Element) => row.getAttribute('value')!;
  const others = $<HTMLTemplateElement>(app, '[data-eats-left]');
  const rows = [...list.children, ...document.importNode(others.content, true).children].sort((a, b) => places.findIndex(one => one.dataset.place === nameOf(a)) - places.findIndex(one => one.dataset.place === nameOf(b)));
  let shown = places.find(place => !place.hidden)!, opener: HTMLElement | null | undefined;
  const beside = () => (scaffold.visible?.length ?? 1) > 1;
  // The list marks the place open beside it; alone, it marks none, so each opens again.
  const mark = () => { list.value = beside() ? shown.dataset.place! : null; back.hidden = beside(); };
  const open = (name: string) => {
    if (shown.dataset.place === name) return;
    shown = places.find(place => place.dataset.place === name)!;
    for (const place of places) place.hidden = place !== shown;
    done.textContent = '';
    if (beside()) appear(shown);
  };
  list.addEventListener('change', event => {
    const { value } = (event as CustomEvent<{ value?: string | null }>).detail ?? {};
    if (value) { opener = list.shadowRoot?.activeElement as HTMLElement | null; open(value); scaffold.show?.('detail'); }
    mark();
  }, { signal });
  filters.addEventListener('change', () => {
    const left = rows.filter(row => filters.value.every(name => row.getAttribute('data-fits')!.split(' ').includes(name)));
    changeRows(list, () => list.replaceChildren(...left));
    count.textContent = `${left.length} of ${rows.length} places`;
    // The place open beside the list is one of those in it.
    if (beside() && !left.some(row => nameOf(row) === shown.dataset.place)) open(nameOf(left[0]!));
    mark();
  }, { signal });
  // The scaffold gives the focus to the list's pane; the place it was opened from has it.
  back.addEventListener('click', () => { scaffold.dismiss?.(); (opener?.isConnected ? opener : null)?.focus({ preventScroll: true }); }, { signal });
  $(app, '[data-eats-actions]').addEventListener('click', event => {
    const said: Record<string, string> = { book: `A table for two at ${shown.dataset.place}, tonight at 19:30.`, way: shown.dataset.way!, share: 'The link is copied.' };
    done.textContent = said[pressed(event, '[data-value]')?.dataset.value ?? ''] ?? done.textContent;
    appear(done);
  }, { signal });
  scaffold.addEventListener('sizechange', mark, { signal });
  void customElements.whenDefined('m-scaffold').then(mark);
  return () => stop.abort();
};
