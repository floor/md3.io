// The caption, on the photo's page as it is typed in the sheet.
function captionPhoto(app, signal) {
  const field = app.querySelector('[data-photo-info] m-text-field');
  field.addEventListener('input', () => { app.querySelector('[data-photo-caption]').textContent = field.value; }, { signal });
}
