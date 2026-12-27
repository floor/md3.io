// One menu for every row: it opens from the button pressed, and acts on that row.
function fileOptions(app, signal) {
  const list = app.querySelector('m-list'), menu = app.querySelector('m-menu'), none = app.querySelector('[data-none]');
  const icons = new Map([...list.children].map((row) => [row, row.getAttribute('leading-icon')]));
  let row;
  // The list keeps its rows' buttons in its own root: the one pressed is on the event's path.
  list.addEventListener('click', (event) => {
    const button = event.composedPath().find((node) => node.hasAttribute?.('data-opens'));
    if (!button) return;
    row = [...list.children].find((item) => item.getAttribute('value') === button.dataset.row);
    menu.anchor = button;
    menu.show();
  }, { signal });
  menu.addEventListener('select', (event) => {
    const choice = event.detail.value;
    if (choice === 'star') row.setAttribute('leading-icon', row.getAttribute('leading-icon') === starsFillIcon ? icons.get(row) : starsFillIcon);
    if (choice === 'top') list.prepend(row);
    if (choice === 'delete') row.remove();
    if (choice === 'duplicate') {
      const model = app.querySelector('[data-row-of]'), name = `${row.getAttribute('headline')}, copy`;
      const copy = (model.content?.firstElementChild ?? model.firstElementChild).cloneNode(true), button = copy.querySelector('m-icon-button');
      for (const [key, value] of Object.entries({ value: name, headline: name, 'supporting-text': 'Just now', 'leading-icon': icons.get(row) })) copy.setAttribute(key, value);
      button.dataset.row = name;
      button.setAttribute('aria-label', `Options for ${name}`);
      icons.set(copy, icons.get(row));
      row.after(copy);
    }
    none.hidden = list.children.length > 0;
  }, { signal });
}
