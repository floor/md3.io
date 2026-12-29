// A message chosen opens beside the list, or in its place where one pane shows; Back returns to the list.
export function openMessage(app, signal) {
  const scaffold = app.querySelector('m-scaffold'), list = app.querySelector('m-list'), message = app.querySelector('[data-mail]');
  const back = app.querySelector('[data-scaffold-back]'), messages = JSON.parse(message.dataset.mail);
  let shown = 0;
  const beside = () => scaffold.visible?.length > 1;
  // The list marks the message beside it; alone, it marks none, so each opens again.
  const mark = () => {
    list.value = beside() ? String(shown) : null;
    back.hidden = beside();
  };
  list.addEventListener('change', (event) => {
    if (event.detail?.value) {
      shown = Number(event.detail.value);
      const { from, subject, time, body } = messages[shown];
      message.querySelector('[data-mail-subject]').textContent = subject;
      message.querySelector('[data-mail-initial]').textContent = from[0];
      message.querySelector('[data-mail-from]').textContent = from;
      message.querySelector('[data-mail-time]').textContent = `to me · ${time}`;
      message.querySelector('[data-mail-body]').replaceChildren(...body.map((text) => Object.assign(document.createElement('p'), { textContent: text })));
      scaffold.show('detail');
    }
    mark();
  }, { signal });
  back.addEventListener('click', () => scaffold.dismiss(), { signal });
  scaffold.addEventListener('sizechange', mark, { signal });
  requestAnimationFrame(mark);
}
