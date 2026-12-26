// Save says so; a change after that can be saved again.
function saveProfile(app) {
  const save = app.querySelector('[data-save]');
  save.addEventListener('click', () => {
    save.textContent = 'Saved';
    app.querySelector('m-snackbar').show();
  });
  app.addEventListener('input', () => { save.textContent = 'Save'; });
}
