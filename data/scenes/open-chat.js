// A person pressed opens the conversation, read from then on: the badges count what is left.
function openChat(app, signal) {
  const screen = app.querySelector('m-scaffold'), chat = app.querySelector('[data-chat]');
  const log = chat.querySelector('[data-chat-log]'), answer = chat.querySelector('[data-chat-answer]');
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
    screen.inert = shown;
    (shown ? chat.querySelector('[data-chat-back]') : opener.isConnected ? opener : person.closest('m-list')).focus();
  };
  const read = (row) => {
    const list = row.closest('m-list');
    const badge = `[data-unread-of="${row.getAttribute('value')}"]`;
    (list.shadowRoot?.querySelector(badge) ?? row.querySelector(badge))?.remove();
    row.removeAttribute('data-unread');
    const left = [...list.children].reduce((sum, item) => sum + Number(item.dataset.unread ?? 0), 0);
    const destination = app.querySelector(`m-navigation-bar-item[value="${list.dataset.for}"]`);
    if (left) destination?.setAttribute('badge', left);
    else destination?.removeAttribute('badge');
  };
  app.addEventListener('activate', (event) => {
    const list = event.target;
    person = [...list.children].find((row) => row.getAttribute('value') === event.detail.value);
    // The list keeps its rows' buttons in its own root.
    opener = list.shadowRoot?.activeElement ?? list;
    list.value = null;
    if (!person) return;
    chat.querySelector('m-app-bar').setAttribute('headline', person.getAttribute('headline'));
    log.replaceChildren();
    line(person.getAttribute('supporting-text'), false);
    for (const text of said.get(person) ?? []) line(text, true);
    read(person);
    show(true);
  }, { signal });
  const send = () => {
    const text = answer.value.trim();
    if (!text) return;
    said.set(person, [...(said.get(person) ?? []), text]);
    line(text, true);
    answer.value = '';
  };
  chat.querySelector('[data-chat-back]').addEventListener('click', () => show(false), { signal });
  chat.querySelector('[data-chat-send]').addEventListener('click', send, { signal });
  answer.addEventListener('keydown', (event) => { if (event.key === 'Enter') send(); }, { signal });
}
