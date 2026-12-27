// The bell opens the updates and loses its badge: they are seen.
function openUpdates(app, signal) {
  const screen = app.querySelector('m-scaffold'), updates = app.querySelector('[data-updates]');
  const show = (shown) => {
    updates.hidden = !shown;
    screen.inert = shown;
  };
  app.querySelector('[data-opens-updates]').addEventListener('click', () => {
    screen.querySelector('m-badge')?.remove();
    show(true);
  }, { signal });
  updates.querySelector('[data-updates-back]').addEventListener('click', () => show(false), { signal });
}
