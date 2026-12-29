export const parts = { lists: 'm-list[data-for]*', destinations: 'm-navigation-bar, m-navigation-rail', screen: 'm-scaffold', chat: '[data-chat]', bar: '[data-chat] m-app-bar', log: '[data-chat-log]', answer: '[data-chat-answer]', back: '[data-chat-back]', send: '[data-chat-send]' };

// A person pressed opens the conversation, read from then on: the badges count what is left.
export function openChat({ lists, destinations, screen, chat, bar, log, answer, back, send }) {
  const said = new Map();
  let person, opener;
  const line = (text, mine) => {
    const bubble = document.createElement('p');
    bubble.className = mine ? 'chat__line chat__line--mine' : 'chat__line';
    bubble.textContent = text;
    log.append(bubble);
  };
  const show = (shown) => {
    chat.hidden = !shown;
    screen.element.inert = shown;
    (shown ? back.element : opener).focus();
  };
  const read = (list) => {
    if (!person.unread) return;
    person.unread = 0;
    person.trailing.content.querySelector('.mtrl-badge').remove();
    const left = list.getAllItems().reduce((sum, { unread = 0 }) => sum + unread, 0);
    destinations.setBadge(list.element.dataset.for, left || undefined);
  };
  for (const list of lists) {
    list.on('select', (event) => {
      event.preventDefault();
      person = event.item;
      opener = event.action;
      bar.setTitle(person.headline);
      log.replaceChildren();
      line(person.supportingText, false);
      for (const text of said.get(person) ?? []) line(text, true);
      read(list);
      show(true);
    });
  }
  const sendText = () => {
    const text = answer.getValue().trim();
    if (!text) return;
    said.set(person, [...(said.get(person) ?? []), text]);
    line(text, true);
    answer.setValue('');
  };
  back.on('click', () => show(false));
  send.on('click', sendText);
  answer.input.addEventListener('keydown', (event) => { if (event.key === 'Enter') sendText(); });
}
