// The filters chosen leave the places that fit them all; a place pressed opens beside the list, or in its stead.
function filterPlaces(app, signal) {
  const scaffold = app.querySelector('m-scaffold') ?? app, list = app.querySelector('m-list');
  const filters = app.querySelector('[data-eats-filters]'), back = app.querySelector('[data-eats-back]'), done = app.querySelector('[data-eats-done]');
  const places = [...app.querySelectorAll('[data-place]')], rest = app.querySelector('[data-eats-left]');
  const nameOf = (row) => row.getAttribute('value') ?? row.value, order = places.map((place) => place.dataset.place);
  const rows = [...list.children, ...(rest.content?.children.length ? rest.content : rest).children].sort((a, b) => order.indexOf(nameOf(a)) - order.indexOf(nameOf(b)));
  let shown = places.find((place) => !place.hidden), opener;
  const beside = () => scaffold.visible?.length > 1;
  // The list marks the place open beside it; alone, it marks none, so each opens again.
  const mark = () => {
    list.value = beside() ? shown.dataset.place : null;
    back.hidden = beside();
  };
  const open = (name) => {
    shown = places.find((place) => place.dataset.place === name);
    for (const place of places) place.hidden = place !== shown;
    done.textContent = '';
  };
  list.addEventListener('change', (event) => {
    if (event.detail?.value) {
      // The list keeps its rows' buttons in its own root.
      opener = list.shadowRoot?.activeElement ?? document.activeElement;
      open(event.detail.value);
      scaffold.show('detail');
    }
    mark();
  }, { signal });
  filters.addEventListener('change', () => {
    const left = rows.filter((row) => filters.value.every((name) => row.dataset.fits.split(' ').includes(name)));
    list.replaceChildren(...left);
    app.querySelector('[data-eats-count]').textContent = `${left.length} of ${rows.length} places`;
    if (beside() && !left.some((row) => nameOf(row) === shown.dataset.place)) open(nameOf(left[0]));
    mark();
  }, { signal });
  back.addEventListener('click', () => {
    scaffold.dismiss();
    if (opener?.isConnected) opener.focus();
  }, { signal });
  app.querySelector('[data-eats-actions]').addEventListener('click', (event) => {
    // The set keeps its chips' buttons in its own root: the one pressed is on the event's path.
    const chip = event.composedPath().find((node) => node.matches?.('[data-value]'));
    const said = { book: `A table for two at ${shown.dataset.place}, tonight at 19:30.`, way: shown.dataset.way, share: 'The link is copied.' };
    if (chip) done.textContent = said[chip.dataset.value];
  }, { signal });
  scaffold.addEventListener('sizechange', mark, { signal });
  customElements.whenDefined('m-scaffold').then(mark);
}
