// Each episode comes down from its own row: a circle around the button, which stops it. The steps stand for your own download.
function downloadEpisodes(app, signal) {
  const list = app.querySelector('m-list');
  const running = new Map();
  const buttonOf = (row) => row.querySelector('m-icon-button') ?? list.shadowRoot.querySelector(`[data-row="${row.getAttribute('value')}"]`);
  const show = (row, icon, label, state = '') => {
    const button = buttonOf(row);
    button.setAttribute('icon', icon);
    button.setAttribute('aria-label', `${label} ${row.getAttribute('value')}`);
    row.setAttribute('supporting-text', row.dataset.length + state);
  };
  const stop = (row) => {
    clearInterval(running.get(row));
    running.delete(row);
    buttonOf(row).parentElement.querySelector('m-progress')?.remove();
  };
  const start = (row, from = 0) => {
    stop(row);
    let value = from;
    const circle = document.createElement('m-progress');
    const label = `Downloading ${row.getAttribute('value')}`;
    for (const [key, set] of Object.entries({ variant: 'circular', size: 40, value, 'aria-label': label, style: 'grid-area: 1/1' })) circle.setAttribute(key, set);
    buttonOf(row).before(circle);
    show(row, closeIcon, 'Stop', ' · Downloading');
    running.set(row, setInterval(() => {
      value = Math.min(100, value + 4);
      circle.value = value;
      if (value < 100) return;
      stop(row);
      show(row, deleteIcon, 'Remove', ' · Downloaded');
    }, 400));
  };
  // The list keeps its rows' buttons in its own root: the one pressed is on the event's path.
  list.addEventListener('click', (event) => {
    const button = event.composedPath().find((node) => node.dataset?.does === 'download');
    if (!button) return;
    const row = [...list.children].find((item) => item.getAttribute('value') === button.dataset.row);
    if (running.has(row)) stop(row);
    else if (!button.getAttribute('aria-label').startsWith('Remove')) return start(row);
    show(row, downloadIcon, 'Download');
  }, { signal });
  customElements.whenDefined('m-list').then(() => requestAnimationFrame(() => { if (!signal?.aborted) start(list.children[0], 60); }));
  signal?.addEventListener('abort', () => [...running.keys()].forEach(stop));
}
