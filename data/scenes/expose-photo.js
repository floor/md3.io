// The picture shows what the three values do, in stops from ISO 400, 1/250 s and f/4: twice the light is one more.
function exposePhoto(app, signal) {
  const [iso, shutter, aperture] = app.querySelectorAll('m-scroll-field'), view = app.querySelector('[data-view]');
  const show = () => {
    const stops = Math.round(Math.log2(iso.value / 400) + Math.log2(250 / shutter.value) - 2 * Math.log2(aperture.value / 4));
    view.style.filter = `brightness(${2 ** (stops * 0.45)})`;
    app.querySelector('[data-exposure]').textContent = `Exposure ${stops > 0 ? '+' : stops < 0 ? '−' : ''}${Math.abs(stops)}`;
  };
  for (const field of [iso, shutter, aperture]) field.addEventListener('change', show, { signal });
  app.querySelector('[data-shoot]').addEventListener('click', () => {
    const shot = view.cloneNode();
    shot.removeAttribute('data-view');
    shot.alt = 'The last photo';
    app.querySelector('[data-last]').replaceChildren(shot);
  }, { signal });
}
