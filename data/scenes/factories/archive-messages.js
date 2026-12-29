export const parts = { screen: 'm-scaffold', list: 'm-list', none: '[data-none]', compose: '[data-compose]', editor: '[data-editor]', fields: '[data-editor] m-text-field*', discard: '[data-editor-close]', send: '[data-editor-send]', snackbar: 'm-snackbar' };

// A message archived leaves the list, and Undo puts it back; the button writes a new one.
export function archiveMessages({ screen, list, none, compose, editor, fields, discard, send, snackbar }) {
  const messages = list.getAllItems();
  let undo;
  const say = (message, back) => {
    undo = back;
    snackbar.setMessage(message);
    snackbar.show();
  };
  const show = () => {
    list.refresh();
    none.hidden = messages.length > 0;
  };
  const write = (open) => {
    editor.hidden = !open;
    screen.element.inert = compose.element.inert = open;
    (open ? fields[0].input : compose.element).focus();
  };
  list.element.addEventListener('click', ({ target }) => {
    if (!target.closest('.mtrl-icon-button')) return;
    const { id } = target.closest('[data-id]').dataset, at = messages.findIndex((message) => message.id === id);
    const [message] = messages.splice(at, 1);
    show();
    say('Message archived', () => {
      messages.splice(at, 0, message);
      show();
    });
  });
  compose.on('click', () => {
    for (const field of fields) field.setValue('');
    write(true);
  });
  discard.on('click', () => write(false));
  send.on('click', () => {
    write(false);
    say('Message sent', () => write(true));
  });
  snackbar.on('action', () => undo?.());
}
