// The picker is a dialog in a phone's window, and docked under its field in a wider one. The day it says shows its plan.
function planEvent(app, signal) {
  const picker = app.querySelector('m-datepicker'), phone = matchMedia('(max-width: 599px)');
  const fit = () => picker.setAttribute('variant', phone.matches ? 'modal' : 'docked');
  phone.addEventListener('change', fit, { signal });
  fit();

  const title = app.querySelector('[data-event-title]'), place = app.querySelector('[data-event-place]');
  // A button's text itself is changed: one whose text is replaced while it is pressed is not clicked.
  const row = app.querySelector('[data-event-new]'), button = app.querySelector('[data-save]');
  const save = [...button.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());
  picker.addEventListener('change', () => {
    // A field cleared has no day.
    const date = picker.value ? new Date(`${picker.value}T00:00`) : null;
    app.querySelector('[data-event-day]').textContent = date?.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) ?? 'No date yet';
    for (const day of app.querySelectorAll('[data-weekday]')) day.hidden = Number(day.dataset.weekday) !== date?.getDay();
    app.querySelector('[data-event-dated]').hidden = !date;
    save.data = 'Save';
  }, { signal });
  for (const field of [title, place]) {
    field.addEventListener('input', () => {
      row.setAttribute('headline', title.value || 'New event');
      row.setAttribute('supporting-text', ['7:30 PM', place.value].filter(Boolean).join(', '));
      save.data = 'Save';
    }, { signal });
  }
  button.addEventListener('click', () => { save.data = 'Saved'; }, { signal });
}
