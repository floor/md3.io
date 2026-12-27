// A destination chosen shows its own list.
function showPlace(app, signal) {
  const lists = [...app.querySelectorAll('[data-for]')];
  app.addEventListener('change', (event) => {
    const { value } = event.detail ?? {};
    if (!lists.some((list) => list.dataset.for === value)) return;
    for (const list of lists) list.hidden = list.dataset.for !== value;
  }, { signal });
}
