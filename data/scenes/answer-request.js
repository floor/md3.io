// An answer takes the buttons' place, and can be taken back.
export function answerRequest(app, signal) {
  const [asked, answered] = app.querySelectorAll('[data-state]'), said = app.querySelector('[data-said]');
  const answers = ['Declined. We will tell Sam.', 'We will remind you on Sunday.', 'You paid Sam €24.60.'];
  const show = (done) => {
    asked.hidden = done;
    answered.hidden = !done;
  };
  [...asked.children].forEach((button, index) => button.addEventListener('click', () => {
    said.textContent = answers[index];
    show(true);
    said.focus({ preventScroll: true });
  }, { signal }));
  app.querySelector('[data-undo]').addEventListener('click', () => {
    show(false);
    asked.lastElementChild.focus({ preventScroll: true });
  }, { signal });
}
