// Refresh looks for the times again, the list still there under the indicator. The pause stands for your own request.
function refreshTables(app, signal) {
  const times = ['19:00', 'Full', '19:30', '20:15', '18:45', '21:00', '20:30', 'Full', '19:45', '20:00', '21:15'];
  const waiting = app.querySelector('[data-state="wait"]');
  let request = 0, turn = 0;
  const refresh = () => {
    clearTimeout(request);
    waiting.hidden = false;
    request = setTimeout(() => {
      turn += 3;
      [...app.querySelector('m-list').children].forEach((row, index) => row.setAttribute('trailing-text', times[(index + turn) % times.length]));
      waiting.hidden = true;
    }, 2800);
  };
  app.querySelector('[data-does="start"]').addEventListener('click', refresh, { signal });
  refresh();
  signal?.addEventListener('abort', () => clearTimeout(request));
}
