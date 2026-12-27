// Save says so; a change after that can be saved again.
function saveProfile(app, signal) {
  const save = app.querySelector('[data-save]');
  save.addEventListener('click', () => {
    save.textContent = 'Saved';
    app.querySelector('m-snackbar').show();
  }, { signal });
  app.addEventListener('input', () => { save.textContent = 'Save'; }, { signal });
}
