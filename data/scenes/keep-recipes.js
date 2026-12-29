// A heart keeps the recipe in the favorites, which the snackbar's View opens.
function keepRecipes(app, signal) {
  const tabs = app.querySelector('[data-tabs]'), parts = [...app.querySelectorAll('[data-tab]')], snackbar = app.querySelector('m-snackbar');
  const list = (tab) => app.querySelector(`[data-tab="${tab}"] m-list`), none = app.querySelector('[data-tab="kept"] [data-none]');
  const rowOf = (from, name) => [...from.children].find((row) => row.getAttribute('value') === name);
  const heartOf = (from, name) => from.querySelector(`[data-row="${name}"]`) ?? from.shadowRoot.querySelector(`[data-row="${name}"]`);
  let act;
  const go = (tab) => {
    tabs.value = tab;
    for (const part of parts) part.hidden = part.dataset.tab !== tab;
    app.querySelector('m-app-bar').setAttribute('headline', parts.find((part) => !part.hidden).dataset.title);
  };
  const keep = (name, on) => {
    const all = list('all'), kept = list('kept'), heart = heartOf(all, name);
    heart.selected = on;
    if (on) {
      const copy = rowOf(all, name).cloneNode(true), own = heart.cloneNode(true);
      own.toggleAttribute('selected', true);
      copy.replaceChildren(own);
      kept.append(copy);
    } else rowOf(kept, name)?.remove();
    none.hidden = kept.children.length > 0;
    snackbar.setAttribute('message', on ? 'Added to favorites' : 'Removed from favorites');
    snackbar.setAttribute('action', on ? 'View' : 'Undo');
    act = () => (on ? go('kept') : keep(name, true));
    snackbar.show();
  };
  tabs.addEventListener('change', (event) => go(event.detail.value), { signal });
  // The lists keep their rows' buttons in their own roots: the one pressed is on the event's path.
  app.addEventListener('click', (event) => {
    const heart = event.composedPath().find((node) => node.hasAttribute?.('data-keep'));
    if (heart) requestAnimationFrame(() => keep(heart.dataset.row, !rowOf(list('kept'), heart.dataset.row)));
  }, { signal });
  snackbar.addEventListener('action', () => act?.(), { signal });
}
