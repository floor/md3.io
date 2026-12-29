// The page shows each choice, and the button says what the printer does.
function previewPrint(app, signal) {
  const page = app.querySelector('[data-page]'), [printer, paper, color, layout] = app.querySelectorAll('m-select');
  const nameOf = (field) => field.querySelector(`[value="${field.value}"]`).textContent;
  // A button's text itself is changed: one whose text is replaced while it is pressed is not clicked.
  const button = app.querySelector('[data-print]'), text = [...button.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());
  for (const field of [printer, paper, color, layout]) {
    field.addEventListener('change', () => {
      page.dataset.paper = paper.value;
      page.dataset.color = color.value;
      page.dataset.layout = layout.value;
      page.ariaLabel = `Preview: ${[paper, layout, color].map(nameOf).join(', ')}`;
      text.data = printer.value === 'pdf' ? 'Save' : 'Print';
    }, { signal });
  }
  button.addEventListener('click', () => { text.data = printer.value === 'pdf' ? 'Saved' : 'Sent'; }, { signal });
}
