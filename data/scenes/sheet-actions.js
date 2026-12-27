// An action closes the sheet, and leaves no row chosen for the next time.
function sheetActions(app, signal) {
  const actions = app.querySelector('[data-sheet-actions]');
  actions.addEventListener('activate', () => {
    actions.value = null;
    app.querySelector('m-bottom-sheet').close();
  }, { signal });
}
