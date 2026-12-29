// Date and Time open the fields that set them, one at a time; their buttons say what is set.
function setAlert(app, signal) {
  const [month, day, year] = app.querySelectorAll('m-scroll-field'), picker = app.querySelector('m-timepicker');
  const parts = [...app.querySelectorAll('[data-part]')];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // A list keeps its row's button in its root.
  const button = (name) => {
    const list = app.querySelector(`[data-part="${name}"] > m-list`);
    return list.querySelector('m-button') ?? list.shadowRoot.querySelector('m-button');
  };
  app.addEventListener('click', (event) => {
    const name = event.composedPath().find((node) => node.dataset?.sets)?.dataset.sets;
    if (!name) return;
    for (const part of parts) {
      const shown = part.dataset.part === name && !part.hasAttribute('data-shown');
      part.toggleAttribute('data-shown', shown);
      part.querySelector('.setting__fields').hidden = !shown;
      button(part.dataset.part).setAttribute('aria-expanded', shown);
    }
  }, { signal });
  const setDate = () => {
    const at = months.indexOf(month.value), days = new Date(year.value, at + 1, 0).getDate(), chosen = Math.min(day.value, days);
    day.setValues(Array.from({ length: days }, (_, index) => index + 1));
    day.setValue(chosen);
    button('date').textContent = new Date(year.value, at, chosen).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };
  for (const field of [month, day, year]) field.addEventListener('change', setDate, { signal });
  for (const type of ['input', 'change']) picker.addEventListener(type, () => {
    const [hours, minutes] = picker.value.split(':');
    button('time').textContent = `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
  }, { signal });
}
