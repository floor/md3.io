export const parts = { scaffold: 'm-scaffold', lists: '[data-opens-detail] m-list*', cards: '[data-opens-detail] m-card[clickable]*', back: '[data-scaffold-back]' };

// A row or a card pressed opens the detail: beside the list, or in its place where one pane shows; Back returns to the list.
export function openPane({ scaffold, lists, cards, back }) {
  const mark = () => {
    back.element.hidden = scaffold.getVisible().length > 1;
  };
  const open = () => {
    scaffold.show('detail');
    mark();
  };
  for (const list of lists) list.on('select', open);
  for (const card of cards) card.element.addEventListener('click', open);
  back.on('click', () => scaffold.dismiss());
  scaffold.on('sizechange', mark);
  requestAnimationFrame(mark);
}
