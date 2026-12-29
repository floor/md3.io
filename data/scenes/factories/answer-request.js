export const parts = { asked: '[data-state="asked"]', buttons: '[data-state="asked"] m-button*', answered: '[data-state="answered"]', said: '[data-said]', undo: '[data-undo]' };

// An answer takes the buttons' place, and can be taken back.
export function answerRequest({ asked, buttons, answered, said, undo }) {
  const answers = ['Declined. We will tell Sam.', 'We will remind you on Sunday.', 'You paid Sam €24.60.'];
  const show = (done) => {
    asked.hidden = done;
    answered.hidden = !done;
  };
  buttons.forEach((button, index) => button.on('click', () => {
    said.textContent = answers[index];
    show(true);
    said.focus({ preventScroll: true });
  }));
  undo.on('click', () => {
    show(false);
    buttons.at(-1).element.focus({ preventScroll: true });
  });
}
