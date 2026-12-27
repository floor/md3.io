// A message archived leaves the list, and Undo puts it back; the button writes a new one.
function archiveMessages(app, signal) {
  const list = app.querySelector('m-list'), snackbar = app.querySelector('m-snackbar'), none = app.querySelector('[data-none]');
  const screen = app.querySelector('m-scaffold'), editor = app.querySelector('[data-editor]'), compose = app.querySelector('[data-compose]');
  let undo;
  const say = (message, back) => {
    undo = back;
    snackbar.setAttribute('message', message);
    snackbar.show();
  };
  const write = (open) => {
    editor.hidden = !open;
    screen.inert = compose.inert = open;
    (open ? editor.querySelector('m-text-field') : compose).focus();
  };
  list.addEventListener('click', (event) => {
    // The list keeps its rows' buttons in its own root: the one pressed is on the event's path.
    const button = event.composedPath().find((node) => node.hasAttribute?.('data-archive'));
    if (!button) return;
    const row = [...list.children].find((item) => item.getAttribute('value') === button.dataset.row), after = row.nextElementSibling;
    row.remove();
    none.hidden = list.children.length > 0;
    say('Message archived', () => {
      list.insertBefore(row, after);
      none.hidden = true;
    });
  }, { signal });
  compose.addEventListener('click', () => {
    for (const field of editor.querySelectorAll('m-text-field')) field.value = '';
    write(true);
  }, { signal });
  editor.querySelector('[data-editor-close]').addEventListener('click', () => write(false), { signal });
  editor.querySelector('[data-editor-send]').addEventListener('click', () => {
    write(false);
    say('Message sent', () => write(true));
  }, { signal });
  snackbar.addEventListener('action', () => undo?.(), { signal });
}
