export const parts = { messages: '[data-message]*', actions: 'm-toolbar m-icon-button*', replyButton: 'm-toolbar m-fab?', reply: '[data-reply]', answer: '[data-reply] m-text-field' };

// The toolbar's buttons deal with the message, which gives way to the next one; Reply opens an answer under it.
export function readMail({ messages, actions, replyButton, reply, answer }) {
  const next = () => {
    const at = messages.findIndex((message) => !message.hidden);
    messages.forEach((message, index) => { message.hidden = index !== (at + 1) % messages.length; });
    reply.hidden = true;
  };
  const write = () => {
    reply.hidden = false;
    reply.scrollIntoView({ block: 'end' });
    answer.input.focus();
  };
  for (const action of actions) action.on('click', action.element.ariaLabel === 'Reply' ? write : next);
  replyButton?.on('click', write);
}
