// A message dealt with gives way to the next one.
function nextMessage(app, signal) {
  const messages = [...app.querySelectorAll('[data-message]')];
  for (const button of app.querySelectorAll('[data-next]')) button.addEventListener('click', () => {
    const at = messages.findIndex((message) => !message.hidden);
    messages.forEach((message, index) => { message.hidden = index !== (at + 1) % messages.length; });
  }, { signal });
}
