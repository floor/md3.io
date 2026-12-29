export const parts = { scaffold: 'm-scaffold', navigation: 'm-navigation-rail, m-navigation-bar*', pane: '[data-pane]', panels: '[data-destination]*', kinds: 'm-segmented-button*', lists: '[data-list]*', map: '[data-map]', town: '[data-town]', groups: '[data-pins]*', back: '[data-map-back]' };

// The rail, or the bar on a phone, changes what is listed; the segmented button, which of its two lists. A row and its pin
// on the map are chosen together, and the map is dragged.
export function findPlaces({ scaffold, navigation, pane, panels, kinds, lists, map, town, groups, back }) {
  let chosen = null, from, dragged = false, opener;
  const beside = () => scaffold.getVisible().length > 1;
  const shown = (list) => !list.element.hidden && !list.element.closest('[data-destination]').hidden;
  const listed = () => lists.find(shown);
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
    if (beside() && chosen) listed().setSelection([chosen]);
    else listed().clearSelection();
    back.element.hidden = beside();
    for (const pin of town.querySelectorAll('[data-pin]')) pin.setAttribute('aria-pressed', pin.dataset.pin === chosen);
  };
  const choose = (name) => {
    chosen = name;
    mark();
    look(pins().filter((pin) => pin.dataset.pin === name));
  };
  const change = (list) => {
    for (const other of lists) if (other.element.parentElement === list.element.parentElement) other.element.hidden = other !== list;
    for (const group of groups) group.hidden = group.dataset.pins !== list.element.dataset.list;
    chosen = null;
    mark();
    look(pins());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) list.element.animate({ opacity: [0, 1] }, { duration: 250 });
  };

  for (const bar of navigation) bar.on('select', ({ id }) => {
    for (const other of navigation) if (other !== bar) other.setActive(id);
    for (const panel of panels) panel.hidden = panel.dataset.destination !== id;
    pane.scrollTop = 0;
    if (!beside()) scaffold.show('list');
    change(listed());
  });
  for (const kind of kinds) kind.on('change', () => {
    const [value] = [kind.getValue()].flat();
    if (value) change(lists.find((list) => list.element.dataset.list === value));
  });
  for (const list of lists) list.on('select', (event) => {
    event.preventDefault();
    opener = event.action;
    choose(event.item.id);
    scaffold.show('detail');
  });
  back.on('click', () => {
    scaffold.dismiss();
    opener?.focus();
  });
  scaffold.on('sizechange', mark);
  requestAnimationFrame(mark);

  town.addEventListener('click', (event) => {
    const pin = event.target.closest('[data-pin]');
    if (!pin || dragged) return;
    choose(pin.dataset.pin);
    // Its row comes into view in the pane.
    const row = listed().element.querySelector(`[data-id="${CSS.escape(chosen)}"]`), box = row?.getBoundingClientRect(), view = pane.getBoundingClientRect();
    if (!box?.height || (box.top >= view.top && box.bottom <= view.bottom)) return;
    pane.scrollTo({ top: pane.scrollTop + box.top - view.top - (view.height - box.height) / 2, behavior: 'smooth' });
  });
  map.addEventListener('pointerdown', (event) => {
    from = { x: event.clientX, y: event.clientY, town: town.getBoundingClientRect(), map: map.getBoundingClientRect() };
    dragged = false;
  });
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
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) map.addEventListener(type, () => {
    from = undefined;
    town.removeAttribute('data-dragging');
  });
}
