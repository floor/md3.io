export const parts = { scaffold: 'm-scaffold', list: 'm-list', messages: '[data-mail]@mail', back: '[data-scaffold-back]', subject: '[data-mail-subject]', initial: '[data-mail-initial]', from: '[data-mail-from]', time: '[data-mail-time]', body: '[data-mail-body]' };

// A message chosen opens beside the list, or in its place where one pane shows; Back returns to the list.
export function openMessage({ scaffold, list, messages, back, subject, initial, from, time, body }) {
  let shown = '0';
  const beside = () => scaffold.getVisible().length > 1;
  // The list marks the message beside it; alone, it marks none, so each opens again.
  const mark = () => {
    if (beside()) list.setSelection([shown]);
    else list.clearSelection();
    back.element.hidden = beside();
  };
  list.on('select', (event) => {
    event.preventDefault();
    shown = event.item.id;
    const message = messages[shown];
    subject.textContent = message.subject;
    initial.textContent = message.from[0];
    from.textContent = message.from;
    time.textContent = `to me · ${message.time}`;
    body.replaceChildren(...message.body.map((text) => Object.assign(document.createElement('p'), { textContent: text })));
    scaffold.show('detail');
    mark();
  });
  back.on('click', () => scaffold.dismiss());
  scaffold.on('sizechange', mark);
  requestAnimationFrame(mark);
}
