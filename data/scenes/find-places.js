// The rail, or the bar on a phone, changes what is listed; the segmented button, which of its two lists. A row and its pin
// on the map are chosen together, and the map is dragged.
export function findPlaces(app, signal) {
  const scaffold = app.querySelector('m-scaffold'), pane = app.querySelector('[data-pane]'), map = app.querySelector('[data-map]'), town = app.querySelector('[data-town]');
  const navigation = [...app.querySelectorAll('m-navigation-rail, m-navigation-bar')], panels = [...app.querySelectorAll('[data-destination]')];
  const back = app.querySelector('[data-map-back]'), groups = [...app.querySelectorAll('[data-pins]')];
  let chosen = null, from, dragged = false, opener;
  const beside = () => scaffold.visible?.length > 1;
  const listed = () => panels.find((panel) => !panel.hidden).querySelector('[data-list]:not([hidden])');
  const pins = () => [...groups.find((group) => !group.hidden).children];

  // The point of the town in the middle of the map, as shares of the town; the stylesheet keeps the map covered.
  const center = (x, y) => {
    town.style.setProperty('--at-x', `${x}%`);
    town.style.setProperty('--at-y', `${y}%`);
  };
  const mean = (some, side) => some.reduce((sum, pin) => sum + parseFloat(pin.style[side]), 0) / some.length;
  const look = (some) => center(mean(some, 'left'), mean(some, 'top'));

  // The list marks the place beside its map; alone, it marks none, so each opens again.
  const mark = () => {
    listed().value = beside() ? chosen : null;
    back.hidden = beside();
    for (const pin of town.querySelectorAll('[data-pin]')) pin.setAttribute('aria-pressed', pin.dataset.pin === chosen);
  };
  const choose = (name) => {
    chosen = name;
    mark();
    look(pins().filter((pin) => pin.dataset.pin === name));
  };
  const change = (list) => {
    for (const other of list.parentElement.querySelectorAll('[data-list]')) other.hidden = other !== list;
    for (const group of groups) group.hidden = group.dataset.pins !== list.dataset.list;
    chosen = null;
    mark();
    look(pins());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) list.animate({ opacity: [0, 1] }, { duration: 250 });
  };

  for (const bar of navigation) bar.addEventListener('change', (event) => {
    const { value } = event.detail;
    for (const other of navigation) if (other.value !== value) other.value = value;
    for (const panel of panels) panel.hidden = panel.dataset.destination !== value;
    pane.scrollTop = 0;
    if (!beside()) scaffold.show('list');
    change(listed());
  }, { signal });
  app.addEventListener('change', (event) => {
    const panel = event.target.closest('[data-destination]'), list = event.target.closest('[data-list]');
    if (!panel) return;
    if (!list) {
      const [value] = [event.detail?.value].flat();
      if (value) change(panel.querySelector(`[data-list="${value}"]`));
    } else if (event.detail?.value) {
      opener = list.shadowRoot?.activeElement;
      choose(event.detail.value);
      scaffold.show('detail');
    } else mark();
  }, { signal });
  back.addEventListener('click', () => {
    scaffold.dismiss();
    opener?.focus();
  }, { signal });
  scaffold.addEventListener('sizechange', mark, { signal });
  customElements.whenDefined('m-scaffold').then(mark);

  town.addEventListener('click', (event) => {
    const pin = event.target.closest('[data-pin]');
    if (!pin || dragged) return;
    choose(pin.dataset.pin);
    // Its row comes into view in the pane.
    const row = listed().shadowRoot?.querySelector(`[data-id="${CSS.escape(chosen)}"]`), box = row?.getBoundingClientRect(), view = pane.getBoundingClientRect();
    if (!box?.height || (box.top >= view.top && box.bottom <= view.bottom)) return;
    const scale = view.height / pane.offsetHeight;
    pane.scrollTo({ top: pane.scrollTop + (box.top - view.top - (view.height - box.height) / 2) / scale, behavior: 'smooth' });
  }, { signal });
  map.addEventListener('pointerdown', (event) => {
    from = { x: event.clientX, y: event.clientY, town: town.getBoundingClientRect(), map: map.getBoundingClientRect() };
    dragged = false;
  }, { signal });
  map.addEventListener('pointermove', (event) => {
    if (!from || (!dragged && Math.hypot(event.clientX - from.x, event.clientY - from.y) < 6)) return;
    dragged = true;
    town.toggleAttribute('data-dragging', true);
    // Where the middle of the map falls on the town, no further than its edges.
    const at = (start, size, moved) => {
      const half = from.map[size] / 2 / from.town[size];
      return Math.min(1 - half, Math.max(half, (from.map[start] - from.town[start] - moved) / from.town[size] + half)) * 100;
    };
    center(at('left', 'width', event.clientX - from.x), at('top', 'height', event.clientY - from.y));
  }, { signal });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) map.addEventListener(type, () => {
    from = undefined;
    town.removeAttribute('data-dragging');
  }, { signal });
}
