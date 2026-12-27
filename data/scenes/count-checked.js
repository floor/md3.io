// How many are ticked, said under them.
function countChecked(app, signal) {
  const boxes = [...app.querySelectorAll('m-checkbox')];
  app.addEventListener('change', () => {
    app.querySelector('[data-counted]').textContent = `${boxes.filter((box) => box.checked).length} of ${boxes.length} packed`;
  }, { signal });
}
