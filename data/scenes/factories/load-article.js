export const parts = { edge: '.wait__edge', progress: 'm-progress', page: '[data-page]', refresh: '[data-does="start"]' };

// First only that the page loads; then, once its size is known, how far it is. The steps stand for your own request.
export function loadArticle({ edge, progress, page, refresh }) {
  let timer = 0;
  const show = (loading) => {
    edge.hidden = !loading;
    page.hidden = loading;
  };
  const load = () => {
    clearTimeout(timer);
    let value = 0;
    show(true);
    progress.setIndeterminate(true);
    const step = () => {
      progress.setIndeterminate(false);
      value = Math.min(100, value + 8);
      progress.setValue(value);
      timer = setTimeout(value < 100 ? step : () => show(false), 300);
    };
    timer = setTimeout(step, 2600);
  };
  refresh.on('click', load);
  load();
}
