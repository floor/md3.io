// Says the table the choices make, and books it.
function bookDinner(app, signal) {
  const [party, time, seat] = app.querySelectorAll('m-select');
  const seats = { terrace: 'on the terrace', inside: 'inside', bar: 'at the bar' };
  // A button's text itself is changed: one whose text is replaced while it is pressed is not clicked.
  const button = app.querySelector('[data-book]'), text = [...button.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());
  for (const field of [party, time, seat]) {
    field.addEventListener('change', () => {
      app.querySelector('[data-table]').textContent = `Tonight at ${time.value} PM, ${party.value} people ${seats[seat.value]}`;
      text.data = 'Book';
    }, { signal });
  }
  button.addEventListener('click', () => { text.data = 'Booked'; }, { signal });
}
