import conversations from '../../assets/playground/chat.json';

// A person chosen opens the conversation beside the list, or in its place where one pane shows; Back returns to the list.
// What is written, or added from the menu, goes to them, and they answer.
export function talk(app, signal) {
  const scaffold = app.querySelector('m-scaffold'), list = app.querySelector('m-list'), log = app.querySelector('[data-talk-log]');
  const bar = app.querySelector('[data-talk-bar]'), back = app.querySelector('[data-talk-back]'), answer = app.querySelector('[data-talk-answer]');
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
    bar.setAttribute('headline', shown.name);
    log.replaceChildren(...said.get(shown).map(lineOf));
  };
  const say = (person, line) => {
    said.get(person).push(line);
    if (person !== shown) return;
    log.append(lineOf(line));
    log.lastElementChild.scrollIntoView({ block: 'nearest' });
  };
  const send = (line) => {
    const person = shown, reply = replies.get(person).shift();
    say(person, { ...line, mine: true });
    if (reply) setTimeout(() => { if (!signal?.aborted) say(person, { text: reply }); }, 1500);
  };
  const sendText = () => {
    if (answer.value.trim()) send({ text: answer.value.trim() });
    answer.value = '';
  };
  // The list marks who is beside it; alone, it marks no one, so each opens again.
  const mark = () => {
    const beside = scaffold.visible?.length > 1;
    list.value = beside ? shown.id : null;
    back.hidden = beside;
  };
  list.addEventListener('change', (event) => {
    if (event.detail?.value) {
      shown = conversations.find(({ id }) => id === event.detail.value);
      open();
      scaffold.show('detail');
    }
    mark();
  }, { signal });
  back.addEventListener('click', () => scaffold.dismiss(), { signal });
  app.querySelector('[data-talk-send]').addEventListener('click', sendText, { signal });
  answer.addEventListener('keydown', (event) => { if (event.key === 'Enter') sendText(); }, { signal });
  app.querySelector('m-menu').addEventListener('select', (event) => send(shown[event.detail.value]), { signal });
  scaffold.addEventListener('sizechange', mark, { signal });
  open();
  requestAnimationFrame(mark);
}
