export const parts = { view: '.photo-view', photos: '[data-photo]*', none: '[data-none]', bar: 'm-app-bar', actions: 'm-toolbar m-icon-button*', snackbar: 'm-snackbar' };

// The toolbar marks or deletes the photo shown; the snackbar says so, and its Undo takes it back.
export function deletePhotos({ view, photos, none, bar, actions, snackbar }) {
  const [favorite, summer, remove] = actions;
  const marks = [[favorite, new Set(), 'favorites'], [summer, new Set(), 'Summer']];
  const left = [...photos];
  let shown = photos.find((photo) => !photo.hidden), undo;
  const say = (message, back) => {
    undo = back;
    snackbar.setMessage(message);
    snackbar.show();
  };
  const show = (photo) => {
    shown = photo;
    for (const one of photos) one.hidden = one !== photo;
    none.hidden = Boolean(photo);
    bar.setTitle(photo?.dataset.title ?? 'Photos');
    for (const [button, marked] of marks) {
      if (marked.has(photo)) button.select();
      else button.deselect();
    }
  };
  for (const [button, marked, album] of marks) {
    const mark = (photo) => {
      if (!marked.delete(photo)) marked.add(photo);
      show(photo);
    };
    button.on('change', () => {
      const photo = shown;
      if (!photo) return button.deselect();
      mark(photo);
      say(marked.has(photo) ? `Added to ${album}` : `Removed from ${album}`, () => mark(photo));
    });
  }
  remove.on('click', () => {
    const photo = shown, at = left.indexOf(photo);
    if (!photo) return;
    left.splice(at, 1);
    show(left[at] ?? left[at - 1]);
    say('Photo moved to the bin', () => {
      left.splice(at, 0, photo);
      show(photo);
    });
  });
  snackbar.on('action', () => undo?.());
}
