export const parts = { choices: 'm-radios*', fee: '[data-fee]', total: '[data-total]', said: '[data-said]', pay: '[data-pay]' };

// Where it goes and how it comes: the fee, the total and the day follow each choice.
export function chooseDelivery({ choices, fee, total, said, pay }) {
  const [place, delivery] = choices;
  const places = { home: '12 Harbour Street', office: '4 Mill Lane, second floor' };
  const ways = { standard: [0, 'In 3 to 5 days'], tomorrow: [4, 'Tomorrow'], tonight: [9, 'Tonight, between 6 and 9 PM'] };
  const euros = (sum) => `€${sum.toFixed(2)}`;
  const comes = () => `${ways[delivery.getValue()][1]}, to ${places[place.getValue()]}`;
  const show = () => {
    const [price] = ways[delivery.getValue()], sum = euros(22.6 + price);
    fee.textContent = price ? euros(price) : 'Free';
    total.textContent = sum;
    pay.setText(`Pay ${sum}`);
    said.textContent = comes();
  };
  for (const choice of choices) choice.on('change', show);
  pay.on('click', () => { said.textContent = `Thank you. ${comes()}`; });
}
