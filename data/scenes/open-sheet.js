// The bar's button opens the sheet, and closes it.
function openSheet(app, signal) {
  const sheet = app.querySelector('m-side-sheet, m-bottom-sheet');
  app.querySelector('[data-catalog-open]').addEventListener('click', () => {
    if (sheet.open) sheet.close();
    else sheet.show();
  }, { signal });
}
