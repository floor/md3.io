export const parts = { cart: 'm-split-button', said: '[data-said]' };

// The button adds a bag at each press; its menu has the other ways to buy.
export function fillCart({ cart, said }) {
  const ways = { now: 'Bought: with you by Thursday', monthly: 'A bag every month, from today', list: 'On your list' };
  let bags = 0;
  cart.on('click', () => {
    bags += 1;
    said.textContent = `${bags === 1 ? '1 bag' : `${bags} bags`} in your cart, €${bags * 14}`;
  });
  cart.on('select', ({ value }) => {
    said.textContent = ways[value];
  });
}
