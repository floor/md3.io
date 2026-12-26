// The menu adds a photo, a place or a file to the conversation; the field a message.
function sendFromMenu(app) {
  const log = app.querySelector('[data-log]'), answer = app.querySelector('[data-answer]');
  const say = (...content) => {
    const line = document.createElement('p');
    line.className = 'chat__line chat__line--mine';
    line.append(...content);
    log.append(line);
    line.scrollIntoView({ block: 'nearest' });
  };
  const send = () => {
    if (answer.value.trim()) say(answer.value.trim());
    answer.value = '';
  };
  app.querySelector('[data-send]').addEventListener('click', send);
  answer.addEventListener('keydown', (event) => { if (event.key === 'Enter') send(); });
  app.querySelector('m-menu').addEventListener('select', (event) => {
    const model = app.querySelector(`[data-sends="${event.detail.value}"]`);
    say(...[...(model.content?.children.length ? model.content : model).children].map((part) => part.cloneNode(true)));
  });
}
