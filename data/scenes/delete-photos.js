// The toolbar marks or deletes the photo shown; the snackbar says so, and its Undo takes it back.
function deletePhotos(app, signal) {
  const view = app.querySelector('.photo-view'), toolbar = app.querySelector('m-toolbar'), snackbar = app.querySelector('m-snackbar');
  const says = { Favorite: ['Added to favorites', 'Removed from favorites'], 'Add to Summer': ['Added to Summer', 'Removed from Summer'] };
  const marks = new Map();
  let undo;
  const photos = () => [...view.querySelectorAll('[data-photo]')];
  const shown = () => photos().find((photo) => !photo.hidden);
  const say = (message, back) => {
    undo = back;
    snackbar.setAttribute('message', message);
    snackbar.show();
  };
  const show = (photo) => {
    for (const one of photos()) one.hidden = one !== photo;
    view.querySelector('[data-none]').hidden = Boolean(photo);
    app.querySelector('m-app-bar').setAttribute('headline', photo?.dataset.title ?? 'Photos');
    for (const button of toolbar.querySelectorAll('[toggle]')) button.selected = Boolean(marks.get(photo)?.has(button.getAttribute('aria-label')));
  };
  const mark = (photo, label) => {
    const own = marks.get(photo) ?? marks.set(photo, new Set()).get(photo);
    if (!own.delete(label)) own.add(label);
    show(photo);
    return own.has(label);
  };
  toolbar.addEventListener('click', (event) => {
    const label = event.target.closest('m-icon-button')?.getAttribute('aria-label'), photo = shown();
    if (!label || !photo) return;
    if (says[label]) {
      // After the button's own toggle.
      requestAnimationFrame(() => say(says[label][mark(photo, label) ? 0 : 1], () => mark(photo, label)));
      return;
    }
    if (label !== 'Delete') return;
    const after = photo.nextElementSibling, all = photos(), at = all.indexOf(photo);
    photo.remove();
    show(all[at + 1] ?? all[at - 1]);
    say('Photo moved to the bin', () => {
      view.insertBefore(photo, after);
      show(photo);
    });
  }, { signal });
  snackbar.addEventListener('action', () => undo?.(), { signal });
}
