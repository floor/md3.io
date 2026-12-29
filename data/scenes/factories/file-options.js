export const parts = { list: 'm-list', menu: 'm-menu', none: '[data-none]' };

// One menu for every row: it opens from the button pressed, and acts on that row.
export function fileOptions({ list, menu, none }) {
  const files = list.getAllItems(), icons = new Map(files.map((file) => [file, file.leading.content]));
  let file;
  list.element.addEventListener('click', ({ target }) => {
    const button = target.closest('.mtrl-icon-button');
    if (!button) return;
    file = files.find(({ id }) => id === button.closest('[data-id]').dataset.id);
    // The one it points at opens it by itself.
    if (menu.getOpener() === button) return;
    menu.setOpener(button);
    menu.open();
  });
  const choices = {
    star() { file.leading = { type: 'icon', content: file.leading.content === starsFillIcon ? icons.get(file) : starsFillIcon }; },
    top() { files.unshift(...files.splice(files.indexOf(file), 1)); },
    delete() { files.splice(files.indexOf(file), 1); },
    duplicate() {
      const name = `${file.headline}, copy`, copy = {
        id: name, headline: name, supportingText: 'Just now', leading: { type: 'icon', content: icons.get(file) },
        trailing: { type: 'control', content: createIconButton({ icon: moreVertIcon, ariaLabel: `Options for ${name}` }).element },
      };
      icons.set(copy, icons.get(file));
      files.splice(files.indexOf(file) + 1, 0, copy);
    },
  };
  menu.on('select', ({ itemId }) => {
    choices[itemId]();
    list.refresh();
    none.hidden = files.length > 0;
  });
}
