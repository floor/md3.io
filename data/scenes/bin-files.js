// A file deleted goes to the bin, one restored goes back; the snackbar's Undo does the contrary.
function binFiles(app, signal) {
  const rail = app.querySelector('[data-tabs]'), parts = [...app.querySelectorAll('[data-tab]')], snackbar = app.querySelector('m-snackbar');
  const list = (tab) => app.querySelector(`[data-tab="${tab}"] m-list`);
  let undo;
  const move = (row, to) => {
    const name = row.getAttribute('headline'), from = row.parentElement, inBin = to === list('bin');
    const button = row.querySelector('m-icon-button') ?? from.shadowRoot.querySelector(`[data-row="${row.getAttribute('value')}"]`);
    button.setAttribute('icon', inBin ? undoIcon : deleteIcon);
    button.setAttribute('aria-label', `${inBin ? 'Restore' : 'Delete'} ${name}`);
    to.append(row);
    for (const part of parts) {
      const none = part.querySelector('[data-none]');
      if (none) none.hidden = part.querySelector('m-list').children.length > 0;
    }
    return () => move(row, from);
  };
  rail.addEventListener('change', (event) => {
    for (const part of parts) part.hidden = part.dataset.tab !== event.detail.value;
    app.querySelector('m-app-bar').setAttribute('headline', parts.find((part) => !part.hidden).dataset.title);
  }, { signal });
  app.addEventListener('click', (event) => {
    // The lists keep their rows' buttons in their own roots: the one pressed is on the event's path.
    const button = event.composedPath().find((node) => node.hasAttribute?.('data-bin'));
    if (!button) return;
    const row = parts.flatMap((part) => [...part.querySelector('m-list').children]).find((item) => item.getAttribute('value') === button.dataset.row);
    const binned = row.parentElement === list('bin');
    undo = move(row, list(binned ? 'all' : 'bin'));
    snackbar.setAttribute('message', `${row.getAttribute('headline')} ${binned ? 'restored' : 'moved to the bin'}`);
    snackbar.show();
  }, { signal });
  snackbar.addEventListener('action', () => undo?.(), { signal });
}
