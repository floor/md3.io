// A marker brings its restaurant into the sheet; the chips leave the markers that fit them all; the map is dragged sideways.
function pickPlaces(app, signal) {
  const places = $PLACES;
  const page = app.querySelector('.map-page'), town = app.querySelector('.town'), sheet = app.querySelector('m-bottom-sheet');
  const markers = [...app.querySelectorAll('.town__marker')], filters = app.querySelector('[data-map-filters]');
  const [rating, hours, about] = sheet.querySelectorAll('.sheet__text');
  const photos = sheet.querySelector('m-carousel'), details = [...sheet.querySelector('m-list').children];
  let x = 0, from, dragged = false;
  const slide = (to) => {
    const past = Math.max(0, (town.offsetWidth - page.clientWidth) / 2);
    x = Math.max(-past, Math.min(past, to));
    town.style.setProperty('--town-x', `${x}px`);
  };
  const choose = (marker) => {
    const place = places[marker.dataset.place];
    for (const one of markers) one.setAttribute('aria-pressed', one === marker);
    sheet.setAttribute('headline', place.name);
    rating.querySelector('span').textContent = place.rating;
    hours.textContent = place.hours;
    about.textContent = place.about;
    photos.replaceChildren(...place.photos.map(([src, alt]) => {
      const photo = document.createElement('m-carousel-item');
      photo.setAttribute('src', src);
      photo.setAttribute('alt', alt);
      return photo;
    }));
    place.details.forEach(([headline, text], index) => {
      details[index].setAttribute('headline', headline);
      details[index].setAttribute('supporting-text', text);
    });
    slide(town.offsetWidth / 2 - marker.offsetLeft - marker.offsetWidth / 2);
    sheet.show();
  };
  town.addEventListener('click', (event) => {
    const marker = event.target.closest('.town__marker');
    if (marker && !dragged) choose(marker);
  }, { signal });
  filters.addEventListener('change', () => {
    for (const marker of markers) marker.hidden = !filters.value.every((one) => marker.dataset.fits.split(' ').includes(one));
  }, { signal });
  town.addEventListener('pointerdown', (event) => {
    from = event.clientX - x;
    dragged = false;
  }, { signal });
  page.addEventListener('pointermove', (event) => {
    if (from === undefined || Math.abs(event.clientX - from - x) < 6) return;
    dragged = true;
    slide(event.clientX - from);
  }, { signal });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) page.addEventListener(type, () => { from = undefined; }, { signal });
}
