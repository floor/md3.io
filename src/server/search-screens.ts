// The apps behind the search in a device stage: an inbox and a recipe book, whose list follows what is searched
// (src/client/catalog/search.ts).
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appScreen } from './app-screen';

const MAIL = [
  ['Ali Connors', 'Brunch this weekend?', '10:12'], ['Sandra Adams', 'Summer barbecue', '9:41'], ['Ines Moreau', 'Lisbon packing list', '9:05'], ['Trevor Hansen', 'The train tickets', 'Thu'], ['Britta Holt', 'Birthday gift', 'Thu'], ['Lily MacDonald', 'Dinner in Lisbon, Saturday at eight', 'Wed'],
  ['Lee Chen', 'Recipe to try', 'Wed'], ['Lumen', 'Your invoice for November', 'Tue'], ['Ada Vale', 'Saturday at the lake', 'Tue'], ['Alejandro Ortega', 'Train to Sintra from Lisbon', 'Mon'], ['Jordan Price', 'Weekend hike', 'Mon'], ['Mia Torres', 'Holiday photos', 'Sun'],
] as const;
export const RECIPES = [
  ['Strawberry jam', 'Four jars', '40 min', 1080], ['Red onion soup', 'Four people', '50 min', 292], ['Lemon broth', 'Two people', '25 min', 326], ['Red cabbage salad', 'Four people', '15 min', 488], ['Raspberry tart', 'Eight slices', '1 h 10', 429], ['Garlic green beans', 'Four people', '20 min', 627],
  ['Lemon oat biscuits', 'Twelve biscuits', '30 min', 835], ['Strawberry muesli', 'One bowl', '5 min', 493], ['Honey dressing', 'One jar', '5 min', 312], ['Grape focaccia', 'Eight slices', '2 h 30', 674], ['Pineapple chutney', 'Two jars', '45 min', 824], ['Fig and almond porridge', 'One bowl', '15 min', 999],
] as const;
export const SEARCH_APPS = {
  mail: { name: 'Inbox', none: 'No messages found', recent: ['Lisbon', 'Invoice', 'Ada Vale'], rows: MAIL.map(([headline, text, time]) => m('list-item', { headline, 'supporting-text': text, 'trailing-text': time, 'leading-avatar': headline.charAt(0) })) },
  recipes: { name: 'Recipes', none: 'No recipes found', recent: ['Strawberry', 'Lemon', 'Soup'], rows: RECIPES.map(([headline, text, time, id]) => m('list-item', { headline, 'supporting-text': text, 'trailing-text': time, 'leading-image': `https://picsum.photos/id/${id}/112/112` })) },
};

/** The app with its search over its list. `opened`: the page shows the search's view open, without taking the focus.
 *  `adaptive`: the view fills a compact screen, and is docked under the bar on a larger one. */
export const searchApp = (app: keyof typeof SEARCH_APPS, search: string, { divided = false, opened = false, adaptive = false }) => {
  const { name, none, rows } = SEARCH_APPS[app];
  return `<div class="property-app property-app--scaffold property-search-frame${divided ? ' property-search-frame--divided' : ''}"${opened ? ' data-search-opened' : ''}${adaptive ? ' data-search-adaptive' : ''}>`
    + `${appScreen({ top: `<div slot="top" class="property-search-frame__scrim" aria-hidden="true"></div><div slot="top" class="property-search-frame__bar">${search.replace('<m-search', '<m-search data-playground-surface="attribute"')}${divided ? m('divider', {}) : ''}</div>`,
      main: `${m('list', { 'aria-label': name, selection: 'none' }, rows.join(''))}<p class="property-search-frame__none" data-search-none hidden><span class="property-symbol">${symbols.search}</span>${none}</p>` })}</div>`;
};
