// A card pressed opens its place over the others; Back returns to the card.
export function openTrip(app, signal) {
  const screen = app.querySelector('m-scaffold'), page = app.querySelector('[data-trip-page]'), plan = app.querySelector('[data-plan]');
  const cards = [...screen.querySelectorAll('m-card')], trips = [...app.querySelectorAll('[data-trip]')], back = page.querySelector('m-icon-button');
  const planned = new Set();
  let open = 0;
  const show = (shown) => {
    page.hidden = !shown;
    screen.inert = shown;
    plan.textContent = planned.has(open) ? 'Planned' : 'Plan a trip';
    (shown ? back : cards[open]).focus({ preventScroll: true });
  };
  cards.forEach((card, index) => card.addEventListener('click', () => {
    open = index;
    trips.forEach((trip, at) => { trip.hidden = at !== index; });
    show(true);
  }, { signal }));
  back.addEventListener('click', () => show(false), { signal });
  page.addEventListener('keydown', (event) => { if (event.key === 'Escape') show(false); }, { signal });
  plan.addEventListener('click', () => {
    planned.add(open);
    plan.textContent = 'Planned';
  }, { signal });
}
