// The button lets the field used last take a typed value.
function typeValue(app) {
  const fields = [...app.querySelectorAll('m-scroll-field')];
  let used = fields[0];
  for (const field of fields) for (const type of ['pointerdown', 'focusin']) field.addEventListener(type, () => { used = field; });
  app.querySelector('[data-type-value]').addEventListener('click', () => {
    used.setMode('input');
    used.focus();
  });
}
