export const parts = { picker: 'm-datepicker', title: '[data-event-title]', place: '[data-event-place]', planned: '[data-event-dated]', day: '[data-event-day]', days: '[data-weekday]*', save: '[data-save]' };

// The day the picker says shows its plan, and the event as it is written.
export function planEvent({ picker, title, place, planned, day, days, save }) {
  picker.on('change', () => {
    // A field cleared has no day.
    const date = picker.getValue();
    day.textContent = date?.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) ?? 'No date yet';
    for (const one of days) one.hidden = Number(one.dataset.weekday) !== date?.getDay();
    planned.element.hidden = !date;
    save.setText('Save');
  });
  for (const field of [title, place]) {
    field.on('input', () => {
      const [row] = planned.getAllItems();
      row.headline = title.getValue() || 'New event';
      row.supportingText = ['7:30 PM', place.getValue()].filter(Boolean).join(', ');
      planned.refresh();
      save.setText('Save');
    });
  }
  save.on('click', () => save.setText('Saved'));
}
