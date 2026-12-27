// The button changes the field from scrolling to typing, and back.
function toggleTyping(app, signal) {
  app.querySelector('[data-scroll-mode-toggle]').addEventListener('click', () => app.querySelector('m-scroll-field').toggleMode(), { signal });
}
