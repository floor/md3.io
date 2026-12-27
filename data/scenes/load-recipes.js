// The rest of the list comes once its end is reached: the indicator is after the last row. The pause stands for your own request.
function loadRecipes(app, signal) {
  const list = app.querySelector('m-list');
  const first = [...list.children];
  const more = app.querySelector('[data-more]');
  // A framework writes the template's rows as its children; HTML as its content.
  const rest = [...(more.content?.children.length ? more.content : more).children];
  const waiting = app.querySelector('[data-state="wait"]'), done = app.querySelector('[data-state="done"]');
  let request = 0;
  const seen = new IntersectionObserver(([end]) => {
    if (!end.isIntersecting || request) return;
    request = setTimeout(() => {
      list.append(...rest.map((row) => row.cloneNode(true)));
      waiting.hidden = true;
      done.hidden = false;
    }, 1600);
  });
  seen.observe(waiting);
  app.querySelector('[data-does="start"]').addEventListener('click', () => {
    list.replaceChildren(...first);
    done.hidden = true;
    waiting.hidden = false;
    request = 0;
  }, { signal });
  signal?.addEventListener('abort', () => {
    seen.disconnect();
    clearTimeout(request);
  });
}
