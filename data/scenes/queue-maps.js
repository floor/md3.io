// Each map tells when it is here: the messages wait for one another. The pause stands for your own download.
function queueMaps(app, signal) {
  const list = app.querySelector('m-list'), snackbar = app.querySelector('m-snackbar');
  const timers = new Set(), ready = [];
  const buttonOf = (row) => row.querySelector('m-icon-button') ?? list.shadowRoot.querySelector(`[data-row="${row.getAttribute('value')}"]`);
  const next = () => {
    if (signal?.aborted || snackbar.open || !ready.length) return;
    snackbar.setAttribute('message', `${ready.shift()} is ready to use offline`);
    snackbar.show();
  };
  const download = (row, wait) => {
    const button = buttonOf(row), city = row.getAttribute('headline'), size = row.getAttribute('supporting-text');
    row.setAttribute('supporting-text', `${size} · Downloading`);
    button.setAttribute('disabled', '');
    const timer = setTimeout(() => {
      timers.delete(timer);
      row.setAttribute('supporting-text', `${size} · On this phone`);
      ready.push(city);
      next();
    }, wait);
    timers.add(timer);
  };
  const waiting = (row) => !buttonOf(row).hasAttribute('disabled');
  list.addEventListener('click', (event) => {
    // The list keeps its rows' buttons in its own root: the one pressed is on the event's path.
    const button = event.composedPath().find((node) => node.hasAttribute?.('data-download'));
    const row = button && [...list.children].find((item) => item.getAttribute('value') === button.dataset.row);
    if (row && waiting(row)) download(row, 1500);
  }, { signal });
  app.querySelector('[data-download-all]').addEventListener('click', () => {
    [...list.children].filter(waiting).forEach((row, index) => download(row, 1200 + index * 500));
  }, { signal });
  snackbar.addEventListener('close', () => setTimeout(next, 200), { signal });
  signal?.addEventListener('abort', () => timers.forEach(clearTimeout));
}
