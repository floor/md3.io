// The bell opens the updates and loses its badge: they are seen.
function openUpdates(app, signal) {
  const screen = app.querySelector('m-scaffold'), updates = app.querySelector('[data-updates]');
  const bell = app.querySelector('[data-opens-updates]'), back = updates.querySelector('[data-updates-back]');
  const show = (shown) => {
    updates.hidden = !shown;
    screen.inert = shown;
    (shown ? back : bell).focus();
  };
  bell.addEventListener('click', () => {
    screen.querySelector('m-badge')?.remove();
    show(true);
  }, { signal });
  back.addEventListener('click', () => show(false), { signal });
}
