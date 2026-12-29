export const parts = { serves: '[data-serves]', fewer: '[aria-label="Fewer people"]', more: '[aria-label="More people"]', amounts: '[data-amount]*' };

// The amounts, written for four, follow the number of people.
export function scaleRecipe({ serves, fewer, more, amounts }) {
  let people = 4;
  const change = (by) => {
    people = Math.min(12, Math.max(2, people + by));
    serves.textContent = people;
    for (const amount of amounts) amount.textContent = `${Math.round((amount.dataset.amount * people) / 4)} g`;
  };
  fewer.on('click', () => change(-1));
  more.on('click', () => change(1));
}
