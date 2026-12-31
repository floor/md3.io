// The button adds a bag at each press; its menu has the other ways to buy.
export function fillCart(app, signal) {
  const cart = app.querySelector('m-split-button'), said = app.querySelector('[data-said]');
  const ways = { now: 'Bought: with you by Thursday', monthly: 'A bag every month, from today', list: 'On your list' };
  let bags = 0;
  cart.addEventListener('click', () => {
    bags += 1;
    said.textContent = `${bags === 1 ? '1 bag' : `${bags} bags`} in your cart, €${bags * 14}`;
  }, { signal });
  cart.addEventListener('select', (event) => {
    said.textContent = ways[event.detail.value];
  }, { signal });
}
