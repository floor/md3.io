// The toolbar's buttons deal with the message, which gives way to the next one; Reply opens an answer under it.
function readMail(app, signal) {
  const messages = [...app.querySelectorAll('[data-message]')], reply = app.querySelector('[data-reply]');
  app.querySelector('m-toolbar').addEventListener('click', (event) => {
    const label = event.target.closest('m-icon-button, m-fab')?.getAttribute('aria-label');
    if (!label) return;
    reply.hidden = label !== 'Reply';
    if (label === 'Reply') {
      reply.scrollIntoView({ block: 'end' });
      reply.querySelector('m-text-field').focus();
      return;
    }
    const at = messages.findIndex((message) => !message.hidden);
    messages.forEach((message, index) => { message.hidden = index !== (at + 1) % messages.length; });
  }, { signal });
}
