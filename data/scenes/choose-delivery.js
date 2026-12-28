// Where it goes and how it comes: the fee, the total and the day follow each choice.
export function chooseDelivery(app, signal) {
  const [place, delivery] = app.querySelectorAll('m-radios'), said = app.querySelector('[data-said]'), pay = app.querySelector('[data-pay]');
  const places = { home: '12 Harbour Street', office: '4 Mill Lane, second floor' };
  const ways = { standard: [0, 'In 3 to 5 days'], tomorrow: [4, 'Tomorrow'], tonight: [9, 'Tonight, between 6 and 9 PM'] };
  const chosen = { place: 'home', way: 'tomorrow' };
  const euros = (sum) => `€${sum.toFixed(2)}`;
  const show = () => {
    const [fee, when] = ways[chosen.way], total = euros(22.6 + fee);
    app.querySelector('[data-fee]').textContent = fee ? euros(fee) : 'Free';
    app.querySelector('[data-total]').textContent = total;
    pay.textContent = `Pay ${total}`;
    said.textContent = `${when}, to ${places[chosen.place]}`;
  };
  place.addEventListener('change', (event) => { chosen.place = event.detail.value; show(); }, { signal });
  delivery.addEventListener('change', (event) => { chosen.way = event.detail.value; show(); }, { signal });
  pay.addEventListener('click', () => { said.textContent = `Thank you. ${ways[chosen.way][1]}, to ${places[chosen.place]}`; }, { signal });
}
