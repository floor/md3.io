// The places that fit what is ticked: any of the types, and every extra.
function filterStays(app, signal) {
  const kinds = ['House', 'Cabin', 'Tent', 'Historic'];
  const stays = [
    ['House', 'Breakfast', 'Water view'], ['Cabin', 'Pets welcome'], ['House', 'Breakfast'], ['Cabin', 'Water view', 'Pets welcome'],
    ['Historic', 'Breakfast'], ['House', 'Water view'], ['Tent', 'Breakfast', 'Pets welcome'], ['House', 'Breakfast', 'Pets welcome'], ['Historic', 'Pets welcome'],
  ];
  const list = app.querySelector('.stays__list'), rest = app.querySelector('[data-stays-left]');
  const left = rest ? [...(rest.content?.children.length ? rest.content : rest).children] : [];
  const places = [...app.querySelectorAll('[data-stay]'), ...left].filter((place, index, all) => all.indexOf(place) === index)
    .sort((a, b) => a.dataset.stay - b.dataset.stay);
  const boxes = [...app.querySelectorAll('[data-stays-filters] m-checkbox')];
  const show = () => {
    const ticked = boxes.filter((box) => box.checked).map((box) => box.getAttribute('value') ?? box.value);
    const types = ticked.filter((name) => kinds.includes(name)), extras = ticked.filter((name) => !kinds.includes(name));
    const fits = places.filter((place) => {
      const has = stays[place.dataset.stay];
      return (!types.length || types.includes(has[0])) && extras.every((extra) => has.includes(extra));
    });
    if (list) list.replaceChildren(...fits);
    else for (const place of places) place.hidden = !fits.includes(place);
    app.querySelector('[data-stays-count]').textContent = `${fits.length} of ${places.length} places`;
    const button = app.querySelector('[data-stays-show]');
    if (button) button.textContent = `Show ${fits.length} ${fits.length === 1 ? 'place' : 'places'}`;
  };
  app.querySelector('[data-stays-filters]').addEventListener('change', show, { signal });
  app.querySelector('[data-stays-clear]').addEventListener('click', () => {
    for (const box of boxes) box.checked = false;
    show();
  }, { signal });
  app.querySelector('[data-stays-show]')?.addEventListener('click', () => app.querySelector('m-side-sheet').close(), { signal });
}
