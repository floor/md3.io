// The button opens an empty page to write on, a row its own text; Save keeps it in the list.
function writeItems(app, signal) {
  const screen = app.querySelector('m-scaffold'), editor = app.querySelector('[data-fab-editor]');
  const fab = app.querySelector('m-fab, m-extended-fab');
  const list = app.querySelector('[data-fab-items]'), count = app.querySelector('[data-fab-count]');
  const fields = [...editor.querySelectorAll('[data-fab-field]')];
  let editing, opener, added = 0;
  const show = (shown) => {
    editor.hidden = !shown;
    screen.inert = fab.inert = shown;
    // The list keeps its rows' buttons in its own root; a row whose text changed has a new one.
    if (shown) opener = editing ? list.shadowRoot?.activeElement : fab;
    (shown ? editor.querySelector('m-text-field') : opener?.isConnected ? opener : list).focus();
  };
  const edit = (row) => {
    editing = row;
    for (const field of fields) field.value = row?.getAttribute(field.dataset.fabField) ?? '';
    show(true);
  };
  fab.addEventListener('click', () => edit(), { signal });
  list.addEventListener('activate', (event) => {
    list.value = null;
    edit([...list.children].find((row) => row.getAttribute('value') === event.detail.value));
  }, { signal });
  editor.querySelector('[data-fab-close]').addEventListener('click', () => show(false), { signal });
  editor.querySelector('[data-fab-keep]').addEventListener('click', () => {
    show(false);
    // A message is sent; a note goes to the list.
    if (!fields.length) return void (count.textContent = 'Message sent');
    if (!fields.some((field) => field.value.trim())) return;
    const row = editing ?? document.createElement('m-list-item');
    for (const field of fields) row.setAttribute(field.dataset.fabField, field.value.trim() || 'Untitled');
    if (editing) return;
    row.setAttribute('value', `new-${++added}`);
    list.prepend(row);
    count.textContent = `${list.children.length} ${count.dataset.many}`;
  }, { signal });
}
