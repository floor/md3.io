import messages from '../../assets/playground/mail.json';

// A message chosen opens beside the list, or in its place where one pane shows; Back returns to the list.
export function openMessage(app, signal) {
  const scaffold = app.querySelector('m-scaffold'), list = app.querySelector('m-list'), back = app.querySelector('[data-scaffold-back]');
  let shown = messages[0];
  const write = () => {
    app.querySelector('[data-mail-subject]').textContent = shown.subject;
    app.querySelector('[data-mail-initial]').textContent = shown.from[0];
    app.querySelector('[data-mail-from]').textContent = shown.from;
    app.querySelector('[data-mail-time]').textContent = `to me · ${shown.time}`;
    app.querySelector('[data-mail-body]').replaceChildren(...shown.body.map((text) => Object.assign(document.createElement('p'), { textContent: text })));
  };
  // The list marks the message beside it; alone, it marks none, so each opens again.
  const mark = () => {
    const beside = scaffold.visible?.length > 1;
    list.value = beside ? shown.id : null;
    back.hidden = beside;
  };
  list.addEventListener('change', (event) => {
    if (event.detail?.value) {
      shown = messages.find(({ id }) => id === event.detail.value);
      write();
      scaffold.show('detail');
    }
    mark();
  }, { signal });
  back.addEventListener('click', () => scaffold.dismiss(), { signal });
  scaffold.addEventListener('sizechange', mark, { signal });
  write();
  requestAnimationFrame(mark);
}
