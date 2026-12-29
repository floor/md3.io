export const parts = { scaffold: 'm-scaffold', filters: '[data-eats-filters]', count: '[data-eats-count]', list: 'm-list', left: '[data-eats-left]', back: '[data-eats-back]', places: '[data-place]*', actions: '[data-eats-actions]', done: '[data-eats-done]' };

// The filters chosen leave the places that fit them all; a place pressed opens beside the list, or in its stead.
export function filterPlaces({ scaffold, filters, count, list, left, back, places, actions, done }) {
  const order = places.map((place) => place.dataset.place), rows = list.getAllItems();
  const all = [...rows, ...left].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  let shown = places.find((place) => !place.hidden), opener;
  const beside = () => scaffold.getVisible().length > 1;
  // The list marks the place open beside it; alone, it marks none, so each opens again.
  const mark = () => {
    if (beside()) list.setSelection([shown.dataset.place]);
    else list.clearSelection();
    back.element.hidden = beside();
  };
  const open = (name) => {
    shown = places.find((place) => place.dataset.place === name);
    for (const place of places) place.hidden = place !== shown;
    done.textContent = '';
  };
  list.on('select', (event) => {
    event.preventDefault();
    opener = event.action;
    open(event.item.id);
    scaffold.show('detail');
    mark();
  });
  filters.on('change', () => {
    const chosen = filters.getSelectedValues(), fits = all.filter((row) => chosen.every((name) => row.fits.split(' ').includes(name)));
    rows.splice(0, rows.length, ...fits);
    list.refresh();
    count.textContent = `${fits.length} of ${all.length} places`;
    if (beside() && !fits.some((row) => row.id === shown.dataset.place)) open(fits[0].id);
    mark();
  });
  back.on('click', () => {
    scaffold.dismiss();
    if (opener?.isConnected) opener.focus();
  });
  actions.element.addEventListener('click', ({ target }) => {
    const chip = target.closest('[data-value]');
    const said = { book: `A table for two at ${shown.dataset.place}, tonight at 19:30.`, way: shown.dataset.way, share: 'The link is copied.' };
    if (chip) done.textContent = said[chip.dataset.value];
  });
  scaffold.on('sizechange', mark);
  requestAnimationFrame(mark);
}
