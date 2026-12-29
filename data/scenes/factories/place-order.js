export const parts = { form: 'form', fields: 'm-text-field*', submit: '[type="submit"]', status: '[role="status"]' };

// The browser checks the form; what is wrong is said under its field, until it is right.
export function placeOrder({ form, fields, submit, status }) {
  const wrong = { name: 'Enter your name', email: 'Enter an email, such as ada@example.com', street: 'Enter a street and a number', postcode: 'Enter 5 digits', city: 'Enter a city' };
  const when = status.textContent, errors = new Set();
  for (const field of fields) {
    field.on('input', () => {
      submit.setText('Place order');
      status.textContent = when;
      if (!errors.has(field) || !field.input.validity.valid) return;
      errors.delete(field);
      field.setError(false);
      field.removeSupportingText();
    });
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    for (const field of fields) {
      if (field.input.validity.valid) continue;
      errors.add(field);
      field.setError(true);
      field.setSupportingText(wrong[field.input.name], true);
    }
    if (errors.size) return [...errors][0].input.focus();
    submit.setText('Order placed');
    status.textContent = 'Thank you. It comes tomorrow, between 9 and 11 AM';
  });
}
