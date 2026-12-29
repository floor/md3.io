export const parts = { menu: 'm-menu', list: 'm-list' };

// The menu's choice sorts the list.
export function sortSongs({ menu, list }) {
  const added = [...list.getAllItems()];
  const by = (name) => (a, b) => a[name].localeCompare(b[name]);
  const seconds = ({ trailing }) => trailing.content.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
  const orders = { added: () => 0, title: by('headline'), artist: by('supportingText'), longest: (a, b) => seconds(b) - seconds(a) };
  menu.on('select', ({ itemId }) => {
    list.getAllItems().splice(0, Infinity, ...[...added].sort(orders[itemId]));
    list.refresh();
  });
}
