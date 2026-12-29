export const parts = { form: 'form', email: 'm-text-field[name="email"]', sent: '[data-sent]', address: '[data-address]', title: '[data-sent] .account__title', back: '[data-back]' };

// The browser checks the form; what is wrong is said under its field. Then the link is on its way.
export function createAccount({ form, email, sent, address, title, back }) {
  const hint = 'We send you a link to confirm it';
  let wrong = false;
  const say = (error) => {
    wrong = error;
    email.setError(error);
    email.setSupportingText(error ? 'Enter an email, such as ada@example.com' : hint, error);
  };
  email.on('input', () => { if (wrong && email.input.validity.valid) say(false); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!email.input.validity.valid) {
      say(true);
      return email.input.focus();
    }
    address.textContent = email.getValue();
    form.hidden = true;
    sent.hidden = false;
    title.focus();
  });
  back.on('click', () => {
    sent.hidden = true;
    form.hidden = false;
    email.input.focus();
  });
}
