// Looks for a table, then offers the times found. The pause stands for your own request.
function bookTable(app, signal) {
  let search = 0;
  const show = (state) => {
    for (const part of app.querySelectorAll('[data-state]')) part.hidden = part.dataset.state !== state;
  };
  const find = () => {
    show('wait');
    search = setTimeout(() => show('done'), 3600);
  };
  app.addEventListener('click', (event) => {
    const button = event.target.closest('[data-does]');
    if (!button) return;
    if (button.dataset.does === 'start') find();
    if (button.dataset.does === 'cancel') {
      clearTimeout(search);
      show('off');
    }
    if (button.dataset.does === 'book') {
      app.querySelector('[data-booked]').textContent = `Four people at ${button.textContent}`;
      show('booked');
    }
  }, { signal });
  find();
  signal?.addEventListener('abort', () => clearTimeout(search));
}
