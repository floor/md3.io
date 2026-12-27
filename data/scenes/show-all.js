// Show all changes the carousel for a grid of its photos, and back.
function showAll(app, signal) {
  const button = app.querySelector('[data-show-all]'), carousel = app.querySelector('m-carousel'), photos = app.querySelector('[data-all-photos]');
  const more = button.textContent, less = button.dataset.showAll;
  button.addEventListener('click', () => {
    photos.hidden = !photos.hidden;
    carousel.hidden = !photos.hidden;
    button.textContent = photos.hidden ? more : less;
    button.setAttribute('aria-expanded', String(!photos.hidden));
  }, { signal });
}
