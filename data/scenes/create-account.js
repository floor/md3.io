// The browser checks the form; what is wrong is said under its field. Then the link is on its way.
function createAccount(app, signal) {
  const form = app.querySelector('form'), sent = app.querySelector('[data-sent]'), email = form.querySelector('m-text-field[name="email"]');
  const hint = email.getAttribute('supporting-text');
  email.addEventListener('invalid', () => {
    email.setAttribute('supporting-text', 'Enter an email, such as ada@example.com');
    email.setAttribute('error', '');
  }, { signal });
  email.addEventListener('input', () => {
    if (!email.matches('[error]:valid')) return;
    email.setAttribute('supporting-text', hint);
    email.removeAttribute('error');
  }, { signal });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.checkValidity()) return email.focus();
    sent.querySelector('[data-address]').textContent = email.value;
    form.hidden = true;
    sent.hidden = false;
    sent.querySelector('[tabindex]').focus();
  }, { signal });
  sent.querySelector('[data-back]').addEventListener('click', () => {
    sent.hidden = true;
    form.hidden = false;
    email.focus();
  }, { signal });
}
