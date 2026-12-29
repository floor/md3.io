// First only that the page loads; then, once its size is known, how far it is. The steps stand for your own request.
function loadArticle(app, signal) {
  const edge = app.querySelector('.wait__edge'), page = app.querySelector('[data-page]');
  const progress = app.querySelector('m-progress');
  let timer = 0;
  const load = () => {
    clearTimeout(timer);
    let value = 0;
    page.hidden = true;
    edge.hidden = false;
    progress.indeterminate = true;
    const step = () => {
      progress.indeterminate = false;
      value = Math.min(100, value + 8);
      progress.value = value;
      timer = setTimeout(value < 100 ? step : () => {
        edge.hidden = true;
        page.hidden = false;
      }, 300);
    };
    timer = setTimeout(step, 2600);
  };
  app.querySelector('[data-does="start"]').addEventListener('click', load, { signal });
  load();
  signal?.addEventListener('abort', () => clearTimeout(timer));
}
