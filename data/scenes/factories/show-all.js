export const parts = { button: '[data-show-all]', carousel: 'm-carousel', photos: '[data-all-photos]' };

// Show all changes the carousel for a grid of its photos, and back.
export function showAll({ button, carousel, photos }) {
  const more = button.getText();
  button.on('click', () => {
    photos.hidden = !photos.hidden;
    carousel.element.hidden = !photos.hidden;
    button.setText(photos.hidden ? more : 'Show fewer');
    button.element.setAttribute('aria-expanded', String(!photos.hidden));
  });
}
