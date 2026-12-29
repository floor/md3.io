// The segmented button's app at a glance, after M3's figure (https://m3.material.io/components/segmented-buttons/guidelines):
// a travel app on material's list-detail scaffold, what there is to choose from beside the map it is on. The rail, a phone's
// bar, changes what is listed; the segmented button, which of its two lists. The map is the bottom sheet's (town-map.ts);
// the sights are Rome's own, the tables and the rooms are invented. What a press does is in data/scenes/find-places.js.
import { renderScaffold } from 'material/components/scaffold/server';
import { symbols } from '../shared/icons';
import { escape, m } from '../shared/markup';
import { PLACES } from '../shared/town-places';
import { appBar } from './app-screen';
import { scaffoldStyles } from './element-styles';
import { TOWN, townCredit, townMap } from './town-map';

type Icon = keyof typeof symbols;
/** A place: its name, where it is in the town's units, what it is, a line about it, and its photo or, for a sight, its icon. */
type Spot = readonly [name: string, at: readonly [number, number], facts: string, about: string, picture: number | Icon];
interface Choice { value: string; text: string; icon: Icon; spots: readonly Spot[] }
interface Destination { value: string; title: string; within: string; icon: Icon; choices: readonly [Choice, Choice] }

/** A restaurant of the bottom sheet's map, with a line short enough for a row. */
const table = (name: string, about: string, photo: number): Spot => {
  const place = PLACES.find(one => one.name === name)!;
  return [name, place.at, `${place.score} ★ · ${place.kind} · ${place.price}`, about, photo];
};
const DESTINATIONS: readonly Destination[] = [
  { value: 'dining', title: 'Dining', within: 'Within a 15 min walk · €–€€€', icon: 'restaurant', choices: [
    { value: 'restaurants', text: 'Restaurants', icon: 'restaurant', spots: [
      table('Trattoria Tigli', 'Fresh from the market', 488), table('Ristorante Lumen', 'Pasta made by hand', 835), table('Pizzeria Nove', 'Nine pizzas and one oven', 42),
      table('Forno Aurora', 'Warm focaccia at eleven', 999), table('Osteria Ponte', 'The catch of the day', 326), table('La Vecchia Torre', 'Wood fire, old tower', 292)] },
    { value: 'bars', text: 'Bars', icon: 'localBar', spots: [
      ['Enoteca Vite', [604, 236], '4.8 ★ · Wine bar · €€', 'Forty wines by the glass', 75], ['Il Cortile', [250, 700], '4.5 ★ · Cocktails · €€', 'Tables in a courtyard', 163],
      ['Goccia', [462, 250], '4.7 ★ · Coffee · €', 'And vermouth from six', 1060], ['Cantina Blu', [520, 430], '4.4 ★ · Live music · €€', 'A band most nights', 453],
      ['Bar Mezzo', [660, 470], '4.3 ★ · Aperitivo · €', 'One long table outside', 882]] }] },
  { value: 'sights', title: 'Sights', within: 'Within a 15 min walk', icon: 'accountBalance', choices: [
    { value: 'landmarks', text: 'Landmarks', icon: 'accountBalance', spots: [
      ['Pantheon', [736, 73], 'Temple · 14 min walk', 'A dome open to the sky', 'accountBalance'], ['Chiesa Nuova', [301, 101], 'Church · 11 min walk', 'Altar paintings by Rubens', 'church'],
      ['Villa Farnesina', [196, 463], 'Museum · 6 min walk', 'Rooms painted by Raphael', 'museum'], ['Santa Maria in Trastevere', [340, 771], 'Church · 9 min walk', 'Gold mosaics over the altar', 'church']] },
    { value: 'outdoors', text: 'Outdoors', icon: 'park', spots: [
      ['Orto Botanico', [76, 589], 'Garden · 8 min walk', 'Palms, bamboo and roses', 'park'], ['Piazza Navona', [516, 73], 'Square · 10 min walk', 'Three fountains', 'landscape'],
      ['Campo de’ Fiori', [466, 319], 'Square · 4 min walk', 'A market in the morning', 'landscape'], ['Largo Argentina', [722, 325], 'Ruins · 9 min walk', 'Four temples, and many cats', 'accountBalance']] }] },
  { value: 'stays', title: 'Stays', within: 'Two guests · 3 nights', icon: 'hotel', choices: [
    { value: 'hotels', text: 'Hotels', icon: 'hotel', spots: [
      ['Albergo Meridiana', [548, 176], '4.6 ★ · €140 a night', 'Behind a door from 1720', 78], ['Casa Gialla', [286, 590], '4.7 ★ · €115 a night', 'A yellow courtyard', 428],
      ['Convento San Leone', [352, 330], '4.5 ★ · €98 a night', 'Rooms round a cloister', 508], ['Hotel Due Rampe', [640, 380], '4.2 ★ · €125 a night', 'Ten rooms, two stairs', 1033]] },
    { value: 'rentals', text: 'Rentals', icon: 'home', spots: [
      ['Terrace in Regola', [500, 420], '4.9 ★ · €160 a night', 'Breakfast over the roofs', 947], ['Attic in Parione', [400, 210], '4.6 ★ · €105 a night', 'Desk and record player', 1059],
      ['Blue studio', [262, 660], '4.4 ★ · €80 a night', 'One room, fresh flowers', 1068], ['Flat on the lane', [590, 500], '4.5 ★ · €95 a night', 'No cars below', 1047]] }] },
];

const row = ([name, , facts, about, picture]: Spot) => m('list-item', { value: name, headline: name, 'supporting-text': `${facts}\n${about}`,
  ...(typeof picture === 'number' ? { 'leading-image': `https://picsum.photos/id/${picture}/112/112` } : { 'leading-icon': symbols[picture] }) },
m('icon-button', { slot: 'trailing', toggle: true, icon: symbols.heart, 'selected-icon': symbols.heartFill, 'aria-label': `Save ${name}` }));
// The town's own names stand by its sights: their pins bring none.
const pin = (icon: Icon, named: boolean) => ([name, [x, y]]: Spot) => `<button type="button" class="property-town__marker" style="left:${x / TOWN.width * 100}%;top:${y / TOWN.height * 100}%" data-pin="${escape(name)}" aria-pressed="false" aria-label="${escape(name)}">`
  + `<span class="property-town__pin" aria-hidden="true"><svg viewBox="0 0 28 36"><path d="M14 36C10 28 1 22 1 13.5a13 13 0 0 1 26 0C27 22 18 28 14 36Z"/></svg>${symbols[icon]}</span>`
  + `${named ? `<span class="property-town__name" aria-hidden="true">${escape(name)}</span>` : ''}</button>`;
const hidden = (is: boolean) => (is ? ' hidden' : '');

/** `button` is the page's own segmented button, which chooses between the first destination's lists. */
export const travelApp = (button: string): string => {
  const buttonOf = ({ title, choices }: Destination, at: number) => (at ? m('segmented-button', { 'aria-label': title }, choices.map(({ value, text }, index) => m('segment', { value, ...(index ? {} : { selected: true }) }, text)).join('')) : button);
  const panel = (destination: Destination, at: number) => `<section data-destination="${destination.value}" aria-label="${destination.title}"${hidden(!!at)}><h2>${destination.title}</h2><p>${destination.within}</p>${buttonOf(destination, at)}`
    + `${destination.choices.map(({ value, text, spots }, index) => m('list', { 'aria-label': text, selection: 'single', 'data-list': value, ...(index ? { hidden: true } : {}) }, spots.map(row).join(''))).join('')}</section>`;
  const items = (tag: string) => DESTINATIONS.map(({ value, title, icon }) => m(tag, { value, icon: symbols[icon] }, title)).join('');
  const pins = DESTINATIONS.flatMap(({ value: destination, choices }, at) => choices.map(({ value, text, icon, spots }, index) => `<div role="group" aria-label="${text} on the map" data-pins="${value}"${hidden(!!(at || index))}>${spots.map(pin(icon, destination !== 'sights')).join('')}</div>`)).join('');
  return `<div class="property-app property-app--scaffold property-travel" data-playground-set data-travel-app>${renderScaffold({ layout: 'list-detail', navigation: 'auto', 'two-pane-min-width': 600, 'fixed-pane-width': 340, 'list-label': 'Places', 'detail-label': 'Map' },
    appBar('Travelr', undefined, [['search', 'Search']])
    + m('navigation-rail', { slot: 'leading', value: 'dining', 'aria-label': 'Travelr', 'expanded-width': 200 }, items('navigation-rail-item'))
    + m('navigation-bar', { slot: 'bottom', value: 'dining', 'aria-label': 'Travelr' }, items('navigation-bar-item'))
    + `<div slot="list" class="property-travel__list" data-pane>${DESTINATIONS.map(panel).join('')}</div>`
    + `<div slot="detail" class="property-travel__map" data-map><div class="property-town" data-town>${townMap}${pins}</div>${m('icon-button', { variant: 'tonal', icon: symbols.arrowBack, 'icon-directional': true, 'aria-label': 'Back to the list', 'data-map-back': true })}${townCredit}</div>`, scaffoldStyles)}</div>`;
};
