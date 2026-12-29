export const parts = { states: '[data-state]*', cancel: '[data-does="cancel"]', starts: '[data-does="start"]*', times: '[data-does="book"]*', booked: '[data-booked]' };

// Looks for a table, then offers the times found. The pause stands for your own request.
export function bookTable({ states, cancel, starts, times, booked }) {
  let search = 0;
  const show = (state) => {
    for (const part of states) part.hidden = part.dataset.state !== state;
  };
  const find = () => {
    show('wait');
    search = setTimeout(() => show('done'), 3600);
  };
  cancel.on('click', () => {
    clearTimeout(search);
    show('off');
  });
  for (const start of starts) start.on('click', find);
  for (const time of times) time.on('click', () => {
    booked.textContent = `Four people at ${time.getText()}`;
    show('booked');
  });
  find();
}
