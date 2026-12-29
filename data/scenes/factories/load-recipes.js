export const parts = { list: 'm-list', more: '[data-more]', waiting: '[data-state="wait"]', done: '[data-state="done"]', again: '[data-does="start"]' };

// The rest of the list comes once its end is reached: the indicator is after the last row. The pause stands for your own request.
export function loadRecipes({ list, more, waiting, done, again }) {
  const rows = list.getAllItems(), first = rows.length;
  let request = 0;
  const show = (all) => {
    list.refresh();
    waiting.hidden = all;
    done.hidden = !all;
  };
  new IntersectionObserver(([end]) => {
    if (!end.isIntersecting || request) return;
    request = setTimeout(() => {
      rows.push(...more);
      show(true);
    }, 1600);
  }).observe(waiting);
  again.on('click', () => {
    rows.length = first;
    request = 0;
    show(false);
  });
}
