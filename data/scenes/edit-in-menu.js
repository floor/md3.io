// The menu's choices, on the photo shown.
function editInMenu(app, signal) {
  const photos = [...app.querySelectorAll('figure')], menu = app.querySelector('m-menu');
  menu.addEventListener('select', (event) => {
    const choice = event.detail.value;
    const at = photos.findIndex((photo) => !photo.hidden), photo = photos[at].querySelector('img');
    if (choice === 'rotate') {
      const turns = Number(photo.dataset.turns ?? 0) + 1;
      photo.dataset.turns = turns;
      photo.classList.toggle('is-across', turns % 2 === 1);
      photo.style.rotate = `${turns * 90}deg`;
    } else if (choice === 'delete') {
      const next = photos[(at + 1) % photos.length];
      photos[at].hidden = true;
      next.hidden = false;
      app.querySelector('m-app-bar').setAttribute('headline', next.dataset.title);
    } else {
      // Black and white, or brighter: a class each.
      photo.classList.toggle({ mono: 'is-mono', bright: 'is-bright' }[choice]);
    }
  }, { signal });
}
