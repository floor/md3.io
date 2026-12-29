export const parts = { parts: '[data-part]*', values: '[data-sets]*', fields: 'm-scroll-field*', picker: 'm-timepicker' };

// Date and Time open the fields that set them, one at a time; their buttons say what is set.
export function setAlert({ parts, values, fields, picker }) {
  const [month, day, year] = fields, [date, time] = values;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  values.forEach((value, at) => value.on('click', () => {
    parts.forEach((part, index) => {
      const shown = index === at && !part.hasAttribute('data-shown');
      part.toggleAttribute('data-shown', shown);
      part.querySelector('.setting__fields').hidden = !shown;
      values[index].element.setAttribute('aria-expanded', shown);
    });
  }));
  const setDate = () => {
    const at = months.indexOf(month.getValue()), days = new Date(year.getValue(), at + 1, 0).getDate(), chosen = Math.min(day.getValue(), days);
    day.setValues(Array.from({ length: days }, (_, index) => index + 1));
    day.setValue(chosen);
    date.setText(new Date(year.getValue(), at, chosen).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }));
  };
  for (const field of fields) field.on('change', setDate);
  for (const event of ['input', 'change']) {
    picker.on(event, () => {
      const [hours, minutes] = picker.getValue().split(':');
      time.setText(`${hours % 12 || 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`);
    });
  }
}
