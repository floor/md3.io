// The amounts, written for four, follow the number of people.
export function scaleRecipe(app, signal) {
  const serves = app.querySelector('[data-serves]'), fewer = app.querySelector('[aria-label="Fewer people"]'), more = app.querySelector('[aria-label="More people"]');
  let people = 4;
  const change = (by) => {
    people = Math.min(12, Math.max(2, people + by));
    serves.textContent = people;
    for (const amount of app.querySelectorAll('[data-amount]')) amount.textContent = `${Math.round((amount.dataset.amount * people) / 4)} g`;
  };
  fewer.addEventListener('click', () => change(-1), { signal });
  more.addEventListener('click', () => change(1), { signal });
}
