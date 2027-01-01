export const parts = { scaffold: 'm-scaffold', list: 'm-list', bar: '[data-talk-bar]', back: '[data-talk-back]', log: '[data-talk-log]', menu: 'm-menu', answer: '[data-talk-answer]', send: '[data-talk-send]' };

// A person chosen opens the conversation beside the list, or in its place where one pane shows; Back returns to the list.
// What is written, or added from the menu, goes to them, and they answer.
export function talk({ scaffold, list, bar, back, log, menu, answer, send }) {
  const said = new Map(conversations.map((person) => [person, [...person.lines]]));
  const replies = new Map(conversations.map((person) => [person, [...person.replies]]));
  let shown = conversations[0];
  const lineOf = ({ text, image, mine }) => {
    const line = document.createElement('p');
    line.className = mine ? 'scaffold-talk__line scaffold-talk__line--mine' : 'scaffold-talk__line';
    line.append(image ? Object.assign(document.createElement('img'), { src: image, alt: text, width: 220, height: 140 }) : text);
    return line;
  };
  const open = () => {
    bar.setTitle(shown.name);
    log.replaceChildren(...said.get(shown).map(lineOf));
  };
  const say = (person, line) => {
    said.get(person).push(line);
    if (person !== shown) return;
    log.append(lineOf(line));
    log.lastElementChild.scrollIntoView({ block: 'nearest' });
  };
  const sendLine = (line) => {
    const person = shown, reply = replies.get(person).shift();
    say(person, { ...line, mine: true });
    if (reply) setTimeout(() => say(person, { text: reply }), 1500);
  };
  const sendText = () => {
    if (answer.getValue().trim()) sendLine({ text: answer.getValue().trim() });
    answer.setValue('');
  };
  // The list marks who is beside it; alone, it marks no one, so each opens again.
  const mark = () => {
    const beside = scaffold.getVisible().length > 1;
    if (beside) list.setSelection([shown.id]);
    else list.clearSelection();
    back.element.hidden = beside;
  };
  list.on('select', (event) => {
    event.preventDefault();
    shown = conversations.find(({ id }) => id === event.item.id);
    open();
    scaffold.show('detail');
    mark();
  });
  back.on('click', () => scaffold.dismiss());
  send.on('click', sendText);
  answer.input.addEventListener('keydown', (event) => { if (event.key === 'Enter') sendText(); });
  menu.on('select', ({ itemId }) => sendLine(shown[itemId]));
  scaffold.on('sizechange', mark);
  open();
  requestAnimationFrame(mark);
}
