// A destination chosen shows its own page.
function showPlace(app, signal) {
  const pages = [...app.querySelectorAll('[data-for]')];
  app.addEventListener('change', (event) => {
    const { value } = event.detail ?? {};
    if (!pages.some((page) => page.dataset.for === value)) return;
    for (const page of pages) page.hidden = page.dataset.for !== value;
  }, { signal });
}
