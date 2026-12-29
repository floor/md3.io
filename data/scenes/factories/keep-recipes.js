export const parts = { tabs: '[data-tabs]', bar: 'm-app-bar', pages: '[data-tab]*', all: '[data-tab="all"] m-list', kept: '[data-tab="kept"] m-list', hearts: '[data-tab="all"] m-icon-button*', keptHearts: '[data-tab="kept"] m-icon-button*', none: '[data-tab="kept"] [data-none]', snackbar: 'm-snackbar' };

// A heart keeps the recipe in the favorites, which the snackbar's View opens.
export function keepRecipes({ tabs, bar, pages, all, kept, hearts, keptHearts, none, snackbar }) {
  const recipes = all.getAllItems(), favorites = kept.getAllItems();
  let act;
  const go = (tab) => {
    const page = pages.find((one) => one.dataset.tab === tab);
    for (const one of pages) one.hidden = one !== page;
    bar.setTitle(page.dataset.title);
  };
  const keep = (recipe, on) => {
    const heart = hearts[recipes.indexOf(recipe)];
    if (on) {
      heart.select();
      favorites.push({ ...recipe, trailing: { type: 'control', content: heartFor(recipe).element } });
    } else {
      heart.deselect();
      favorites.splice(favorites.findIndex(({ id }) => id === recipe.id), 1);
    }
    kept.refresh();
    none.hidden = favorites.length > 0;
    snackbar.setMessage(on ? 'Added to favorites' : 'Removed from favorites');
    snackbar.setAction(on ? 'View' : 'Undo');
    act = () => {
      if (!on) return keep(recipe, true);
      tabs.setActive('kept');
      go('kept');
    };
    snackbar.show();
  };
  // A recipe has a heart in each of the two lists.
  const heartFor = (recipe) => {
    const heart = createIconButton({ icon: favoriteIcon, selectedIcon: favoriteFillIcon, toggle: true, selected: true, ariaLabel: `Favorite: ${recipe.id}` });
    heart.on('change', () => keep(recipe, false));
    return heart;
  };
  recipes.forEach((recipe, index) => hearts[index].on('change', () => keep(recipe, !favorites.some(({ id }) => id === recipe.id))));
  favorites.forEach(({ id }, index) => keptHearts[index].on('change', () => keep(recipes.find((recipe) => recipe.id === id), false)));
  tabs.on('select', ({ id }) => go(id));
  snackbar.on('action', () => act?.());
}
