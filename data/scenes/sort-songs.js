// The menu's choice sorts the list.
function sortSongs(app, signal) {
  const list = app.querySelector('m-list'), added = [...list.children];
  const by = (name) => (a, b) => a.getAttribute(name).localeCompare(b.getAttribute(name));
  const seconds = (row) => row.getAttribute('trailing-text').split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
  const orders = { added: () => 0, title: by('headline'), artist: by('supporting-text'), longest: (a, b) => seconds(b) - seconds(a) };
  app.querySelector('m-menu').addEventListener('select', (event) => {
    list.append(...[...added].sort(orders[event.detail.value]));
  }, { signal });
}
