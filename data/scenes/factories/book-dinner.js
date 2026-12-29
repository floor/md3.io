export const parts = { choices: 'm-select*', table: '[data-table]', book: '[data-book]' };

// Says the table the choices make, and books it.
export function bookDinner({ choices, table, book }) {
  const [party, time, seat] = choices;
  const seats = { terrace: 'on the terrace', inside: 'inside', bar: 'at the bar' };
  for (const choice of choices) {
    choice.on('change', () => {
      table.textContent = `Tonight at ${time.getValue()} PM, ${party.getValue()} people ${seats[seat.getValue()]}`;
      book.setText('Book');
    });
  }
  book.on('click', () => book.setText('Booked'));
}
