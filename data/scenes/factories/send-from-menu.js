export const parts = { menu: 'm-menu', log: '[data-log]', answer: '[data-answer]', send: '[data-send]', photo: '[data-sends="photo"]', place: '[data-sends="place"]', file: '[data-sends="file"]' };

// The menu adds a photo, a place or a file to the conversation; the field a message.
export function sendFromMenu({ menu, log, answer, send, photo, place, file }) {
  const kinds = { photo, place, file };
  const say = (...content) => {
    const line = document.createElement('p');
    line.className = 'chat__line chat__line--mine';
    line.append(...content);
    log.append(line);
    line.scrollIntoView({ block: 'nearest' });
  };
  const sendText = () => {
    if (answer.getValue().trim()) say(answer.getValue().trim());
    answer.setValue('');
  };
  send.on('click', sendText);
  answer.input.addEventListener('keydown', (event) => { if (event.key === 'Enter') sendText(); });
  menu.on('select', ({ itemId }) => say(...kinds[itemId].map((part) => part.cloneNode(true))));
}
