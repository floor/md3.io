export const parts = { messages: '[data-message]*', actions: '[data-next]*' };

// A message dealt with gives way to the next one.
export function nextMessage({ messages, actions }) {
  for (const action of actions) {
    action.on('click', () => {
      const at = messages.findIndex((message) => !message.hidden);
      messages.forEach((message, index) => { message.hidden = index !== (at + 1) % messages.length; });
    });
  }
}
