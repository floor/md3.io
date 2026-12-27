// The apps around the select page's fields in a device stage, each on material's scaffold (the owner, 2026-12-27): a table
// to book, and a recipe to print. The selects are the page's own, written with their code, connected in material's
// group. What a choice does is in src/client/catalog/select-app.ts, and in data/scenes as the reader copies it.
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

const app = (name: string, screen: string) => `<div class="property-app property-app--scaffold property-app--${name}" data-select-app="${name}">${screen}</div>`;
const connected = (label: string, fields: readonly string[]) => m('text-field-group', { 'aria-label': label }, fields.join(''));

const bookingApp = (fields: readonly string[]) => app('booking', appScreen({ top: appBar('Book a table', ['arrowBack', 'All restaurants']),
  main: '<img class="property-booking__photo" src="https://picsum.photos/id/163/824/330" alt="The terrace: a long table, blue chairs, flowers" width="824" height="330">'
    + m('list', { 'aria-label': 'Restaurant', selection: 'none' }, m('list-item', { headline: 'Ristorante Lumen', 'supporting-text': 'Italian, open until 11:00 PM', 'leading-icon': symbols.restaurant }))
    + `<div class="property-booking">${connected('Your table', fields)}<div class="property-booking__end"><p class="property-booking__table" role="status" data-table>Tonight at 7:30 PM, 4 people on the terrace</p>${m('button', { variant: 'filled', 'data-book': true }, 'Book')}</div></div>` }));

const RECIPE = '<div class="property-recipe" aria-hidden="true"><img src="https://picsum.photos/id/835/1200/400" alt="" width="1200" height="400" loading="lazy"><div class="property-recipe__text"><div class="property-recipe__title">Lemon cookies</div>'
  + '<div>Makes 12, in 25 minutes</div><div>200 g oats, 90 g butter, 80 g sugar, 2 lemons</div><div>Grate the lemons, and press the juice of one. Mix it with the oats, the butter and the sugar until it holds together.</div><div>Shape 12 rounds, press them flat, and bake at 180 °C until golden. They keep for a week in a tin.</div>'
  + '<div class="property-recipe__heading">To go with them</div><div>A pot of green tea, or cold milk with a spoon of honey.</div><div>For a softer middle, take them out two minutes earlier and let them cool on the tray.</div></div></div>';
/** A screen of its own, and in a wide window a smaller one over the recipe it prints. The page to print keeps a paper's white and
 *  black in both modes. */
const printApp = (fields: readonly string[]) => app('print', RECIPE + appScreen({ top: appBar('Print', ['close', 'Close'], [m('button', { slot: 'trailing', variant: 'filled', size: 'xs', 'data-print': true }, 'Print')]),
  main: '<div class="property-print"><div class="property-print__preview"><div class="property-print__page" role="img" aria-label="Preview: A4, Portrait, Color" data-page data-paper="a4" data-layout="portrait" data-color="color">'
    + '<img src="https://picsum.photos/id/835/600/400" alt="" width="600" height="400"><div class="property-print__text"><div class="property-print__title">Lemon cookies</div><span>Makes 12, in 25 minutes</span>'
    + '<div>200 g oats<br>90 g butter<br>80 g sugar<br>2 lemons</div><span>Grate the lemons. Mix all of it, shape 12 rounds, and bake at 180 °C until golden.</span></div></div></div>'
    + `${connected('Print settings', fields)}</div>` }));

export const SELECT_APPS = { booking: bookingApp, print: printApp };
