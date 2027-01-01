export const parts = { scaffold: 'm-scaffold', list: 'm-list', back: '[data-scaffold-back]', subject: '[data-mail-subject]', initial: '[data-mail-initial]', from: '[data-mail-from]', time: '[data-mail-time]', body: '[data-mail-body]' };

// A message chosen opens beside the list, or in its place where one pane shows; Back returns to the list.
export function openMessage({ scaffold, list, back, subject, initial, from, time, body }) {
  let shown = messages[0];
  const show = () => {
    subject.textContent = shown.subject;
    initial.textContent = shown.from[0];
    from.textContent = shown.from;
    time.textContent = `to me · ${shown.time}`;
    body.replaceChildren(...shown.body.map((text) => Object.assign(document.createElement('p'), { textContent: text })));
  };
  // The list marks the message beside it; alone, it marks none, so each opens again.
  const mark = () => {
    const beside = scaffold.getVisible().length > 1;
    if (beside) list.setSelection([shown.id]);
    else list.clearSelection();
    back.element.hidden = beside;
  };
  list.on('select', (event) => {
    event.preventDefault();
    shown = messages.find(({ id }) => id === event.item.id);
    show();
    scaffold.show('detail');
    mark();
  });
  back.on('click', () => scaffold.dismiss());
  scaffold.on('sizechange', mark);
  show();
  requestAnimationFrame(mark);
}
