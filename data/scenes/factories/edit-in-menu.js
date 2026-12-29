export const parts = { bar: 'm-app-bar', menu: 'm-menu', photos: 'figure*' };

// The menu's choices, on the photo shown.
export function editInMenu({ bar, menu, photos }) {
  const turns = new Map();
  menu.on('select', ({ itemId }) => {
    const at = photos.findIndex((photo) => !photo.hidden), photo = photos[at].querySelector('img');
    if (itemId === 'rotate') {
      turns.set(photo, (turns.get(photo) ?? 0) + 1);
      photo.classList.toggle('is-across', turns.get(photo) % 2 === 1);
      photo.style.rotate = `${turns.get(photo) * 90}deg`;
    } else if (itemId === 'delete') {
      const next = photos[(at + 1) % photos.length];
      photos[at].hidden = true;
      next.hidden = false;
      bar.setTitle(next.dataset.title);
    } else {
      // Black and white, or brighter: a class each.
      photo.classList.toggle(itemId === 'mono' ? 'is-mono' : 'is-bright');
    }
  });
}
