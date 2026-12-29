export const parts = { card: 'm-card', list: 'm-list' };

// How many tasks are done, under the title: a row and its checkbox are one choice of the list's.
export function countTasks({ card, list }) {
  const said = card.element.querySelector('.mtrl-card__header-subtitle');
  said.role = 'status';
  list.element.addEventListener('click', () => {
    said.textContent = `${list.getSelectedItemIds().length} of ${list.getAllItems().length} done`;
  });
}
