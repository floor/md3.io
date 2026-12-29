// The browser checks the form; what is wrong is said under its field, until it is right.
function placeOrder(app, signal) {
  const form = app.querySelector('form'), status = app.querySelector('[role="status"]'), when = status.textContent;
  const wrong = { name: 'Enter your name', email: 'Enter an email, such as ada@example.com', street: 'Enter a street and a number', postcode: 'Enter 5 digits', city: 'Enter a city' };
  // A button's text itself is changed: one whose text is replaced while it is pressed is not clicked.
  const text = [...form.querySelector('[type="submit"]').childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());
  form.addEventListener('invalid', ({ target: field }) => {
    field.setAttribute('supporting-text', wrong[field.getAttribute('name')]);
    field.setAttribute('error', '');
  }, { capture: true, signal });
  form.addEventListener('input', ({ target: field }) => {
    text.data = 'Place order';
    status.textContent = when;
    if (!field.matches('[error]:valid')) return;
    field.removeAttribute('supporting-text');
    field.removeAttribute('error');
  }, { signal });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.checkValidity()) return form.querySelector('m-text-field[error]').focus();
    text.data = 'Order placed';
    status.textContent = 'Thank you. It comes tomorrow, between 9 and 11 AM';
  }, { signal });
}
