// The search card: <m-search>, and the apps of the Overview's figures (src/server/search-screens.ts).
import 'material/elements/css/search';
import { defineSearch } from 'material/elements';
import { sizeClass } from '../../shared/device-stage';

// A search in a phone's frame opens its view in the phone, not over the page (the owner, 2026-12-10, an exception:
// material always opens it in the top layer, modal when fullscreen, a popover when docked). The view opens as a plain
// dialog instead, and the frame contains it (styles/catalog.css): fullscreen fills the phone's screen; docked keeps
// material's place under the bar, counted from the frame rather than the window.
const inPhone = (visual: Element): (() => void) | void => {
  const observers: MutationObserver[] = [];
  for (const search of visual.querySelectorAll<HTMLElement>('.property-search-frame m-search')) {
    const frame = search.closest<HTMLElement>('.property-search-frame')!;
    const surface = (search.shadowRoot ?? search).querySelector<HTMLDialogElement>('dialog');
    if (!surface || surface.dataset.inPhone) continue;
    surface.dataset.inPhone = '';
    // Its `open`, not show(), which would focus its first button: material focuses the field itself.
    surface.showModal = function () { this.open = true; };
    surface.showPopover = function () { this.removeAttribute('popover'); this.open = true; };
    const fit = () => {
      if (!surface.open) return;
      const box = frame.getBoundingClientRect(), bar = search.getBoundingClientRect();
      // A device stage draws its device at a scale, which the view's own pixels don't have.
      const scale = box.width / frame.offsetWidth || 1;
      for (const [name, value] of [['--mtrl-search-top', (bar.top - box.top) / scale], ['--mtrl-search-left', (bar.left - box.left) / scale], ['--mtrl-search-width', bar.width / scale]] as const) {
        if (surface.style.getPropertyValue(name) !== `${value}px`) surface.style.setProperty(name, `${value}px`);
      }
    };
    const observer = new MutationObserver(fit);
    observer.observe(surface, { attributes: true, attributeFilter: ['style', 'open'] });
    observers.push(observer);
  }
  return () => { for (const observer of observers) observer.disconnect(); };
};

// What is typed narrows the app's list and the suggestions; a suggestion chosen does too, and the view closes on its results.
const searchList = (app: HTMLElement, signal: AbortSignal) => {
  const search = app.querySelector<HTMLElement & { show(): void; value: string }>('m-search')!, list = app.querySelector('m-list')!, none = app.querySelector<HTMLElement>('[data-search-none]')!;
  const rows = [...list.children], recent = [...search.querySelectorAll('m-search-suggestion')];
  const matches = (value: string) => { const query = value.trim().toLowerCase(); return rows.filter(row => `${row.getAttribute('headline')} ${row.getAttribute('supporting-text')}`.toLowerCase().includes(query)); };
  const narrow = (value: string) => {
    const found = matches(value);
    list.replaceChildren(...found);
    list.hidden = !found.length;
    none.hidden = found.length > 0;
    return found;
  };
  search.addEventListener('input', event => {
    const value = (event as CustomEvent<{ value?: string }>).detail?.value;
    if (value === undefined) return;
    const found = narrow(value);
    if (!value.trim()) { search.replaceChildren(...recent); return; }
    search.replaceChildren(...found.slice(0, 6).map(row => {
      const suggestion = recent[0]!.cloneNode() as Element;
      suggestion.removeAttribute('group');
      suggestion.textContent = row.getAttribute(row.getAttribute('headline')!.toLowerCase().includes(value.trim().toLowerCase()) ? 'headline' : 'supporting-text')!;
      suggestion.setAttribute('value', suggestion.textContent);
      return suggestion;
    }));
  }, { signal });
  for (const type of ['select', 'change']) search.addEventListener(type, event => { const value = (event as CustomEvent<{ value?: string }>).detail?.value; if (value !== undefined) narrow(value); }, { signal });
  // Shown open as the page loads, without taking the focus, which the view asks for a frame later.
  if (app.matches('[data-search-opened]')) {
    const input = (search.shadowRoot ?? search).querySelector('input');
    if (!input) return;
    input.focus = () => {};
    search.show();
    requestAnimationFrame(() => requestAnimationFrame(() => { delete (input as Partial<HTMLInputElement>).focus; }));
  }
};

// The view fills a phone and is docked on a tablet, as material's does in a window of that size: here the window is the
// device, whose width the reader changes.
const adapt = (app: HTMLElement): (() => void) => {
  const search = app.querySelector('m-search')!;
  const observer = new ResizeObserver(() => search.setAttribute('view-mode', sizeClass(app.offsetWidth) === 'Compact' ? 'fullscreen' : 'docked'));
  observer.observe(app);
  return () => observer.disconnect();
};

export const define = (visual?: Element): void | (() => void) => {
  defineSearch();
  // A figure's scene may hold a list and a divider, in material's scaffold.
  if (visual?.querySelector('m-scaffold')) void import('./scaffold').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.querySelector('m-divider')) void import('./divider').then(scene => scene.define());
  const app = visual?.querySelector<HTMLElement>('.property-search-frame');
  if (!visual || !app) return;
  const stop = new AbortController();
  let confined: (() => void) | void, adapted: (() => void) | undefined;
  // Once the search has built its view.
  void customElements.whenDefined('m-search').then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
    if (stop.signal.aborted) return;
    confined = inPhone(visual);
    if (app.matches('[data-search-adaptive]')) adapted = adapt(app);
    searchList(app, stop.signal);
  })));
  return () => { stop.abort(); confined?.(); adapted?.(); };
};
