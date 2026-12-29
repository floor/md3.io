export const parts = { page: '.map-page', town: '.town', markers: '.town__marker*', filters: '[data-map-filters]', sheet: 'm-bottom-sheet', texts: 'm-bottom-sheet .sheet__text*', photos: 'm-carousel', details: 'm-list' };

// A marker brings its restaurant into the sheet; the chips leave the markers that fit them all; the map is dragged sideways.
export function pickPlaces({ page, town, markers, filters, sheet, texts, photos, details }) {
  const places = $PLACES;
  const [rating, hours, about] = texts;
  let x = 0, from, dragged = false;
  const slide = (to) => {
    const past = Math.max(0, (town.offsetWidth - page.clientWidth) / 2);
    x = Math.max(-past, Math.min(past, to));
    town.style.setProperty('--town-x', `${x}px`);
  };
  const choose = (marker) => {
    const place = places[marker.dataset.place];
    for (const one of markers) one.setAttribute('aria-pressed', one === marker);
    sheet.setTitle(place.name);
    rating.lastElementChild.textContent = place.rating;
    hours.textContent = place.hours;
    about.textContent = place.about;
    while (photos.slides.getCount()) photos.removeSlide(0);
    photos.addSlides(place.photos.map(([image, alt]) => ({ image, alt })));
    place.details.forEach(([headline, supportingText], index) => Object.assign(details.getAllItems()[index], { headline, supportingText }));
    details.refresh();
    slide(town.offsetWidth / 2 - marker.offsetLeft - marker.offsetWidth / 2);
    sheet.open();
  };
  town.addEventListener('click', (event) => {
    const marker = event.target.closest('.town__marker');
    if (marker && !dragged) choose(marker);
  });
  filters.on('change', () => {
    const chosen = filters.getSelectedValues();
    for (const marker of markers) marker.hidden = !chosen.every((one) => marker.dataset.fits.split(' ').includes(one));
  });
  town.addEventListener('pointerdown', (event) => {
    from = event.clientX - x;
    dragged = false;
  });
  page.addEventListener('pointermove', (event) => {
    if (from === undefined || Math.abs(event.clientX - from - x) < 6) return;
    dragged = true;
    slide(event.clientX - from);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) page.addEventListener(type, () => { from = undefined; });
}
