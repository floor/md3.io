// Says what is on a photo, the indicator over it until the answer comes. The pause stands for your own request.
function lookUp(app, signal) {
  const photos = [...app.querySelectorAll('[data-look]')];
  let search = 0, at = 0;
  const say = (state, name, about) => {
    const held = app.querySelector('[data-state]:focus-within');
    app.querySelector('[data-found]').textContent = name;
    app.querySelector('[data-says]').textContent = about;
    for (const part of app.querySelectorAll('[data-state]')) part.hidden = part.dataset.state !== state;
    // The button that takes the place of the one pressed takes its focus.
    if (held) app.querySelector(`[data-state="${state}"] m-button`).focus();
  };
  const look = () => {
    photos.forEach((photo, index) => { photo.hidden = index !== at; });
    say('wait', 'Looking at your photo', 'It takes a moment');
    search = setTimeout(() => say('done', photos[at].dataset.look, photos[at].dataset.about), 3200);
  };
  app.addEventListener('click', (event) => {
    const button = event.target.closest('[data-does]');
    if (!button) return;
    clearTimeout(search);
    if (button.dataset.does === 'cancel') {
      say('off', 'Not looked up', 'Your photo is still here');
      return;
    }
    if (button.dataset.does === 'other') at = (at + 1) % photos.length;
    look();
  }, { signal });
  look();
  signal?.addEventListener('abort', () => clearTimeout(search));
}
