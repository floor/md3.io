export const parts = { rail: 'm-navigation-rail', bar: 'm-app-bar', pages: '[data-tab]*', lists: '[data-tab] m-list*', snackbar: 'm-snackbar' };

// A file deleted goes to the bin, one restored goes back; the snackbar's Undo does the contrary.
export function binFiles({ rail, bar, pages, lists, snackbar }) {
  const listOf = (tab) => lists[pages.findIndex((page) => page.dataset.tab === tab)], bin = listOf('bin');
  let undo;
  const move = (file, from, to) => {
    from.getAllItems().splice(from.getAllItems().indexOf(file), 1);
    to.getAllItems().push(file);
    file.trailing = { type: 'control', content: createIconButton({ icon: to === bin ? undoIcon : deleteIcon, ariaLabel: `${to === bin ? 'Restore' : 'Delete'} ${file.headline}` }).element };
    for (const list of [from, to]) {
      list.refresh();
      const none = list.element.parentElement.querySelector('[data-none]');
      if (none) none.hidden = list.getAllItems().length > 0;
    }
    return () => move(file, to, from);
  };
  for (const list of lists) {
    list.element.addEventListener('click', ({ target }) => {
      if (!target.closest('.mtrl-icon-button')) return;
      const { id } = target.closest('[data-id]').dataset, file = list.getAllItems().find((item) => item.id === id);
      undo = move(file, list, list === bin ? listOf('all') : bin);
      snackbar.setMessage(`${file.headline} ${list === bin ? 'restored' : 'moved to the bin'}`);
      snackbar.show();
    });
  }
  rail.on('select', ({ id }) => {
    for (const page of pages) page.hidden = page.dataset.tab !== id;
    bar.setTitle(pages.find((page) => !page.hidden).dataset.title);
  });
  snackbar.on('action', () => undo?.());
}
