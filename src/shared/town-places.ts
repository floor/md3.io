// The restaurants on the bottom sheet's map of Rome, all invented (src/server/sheet-screens.ts draws them, src/client/catalog/bottom-sheet.ts
// brings one into the sheet as its marker is pressed). `at` is in the town's units (src/server/town-map.ts).
import { symbols } from './icons';
import { m } from './markup';

export interface Place {
  name: string; at: [number, number]; score: string; reviews: string; kind: string; price: string; until?: string; opens?: string; walk: number;
  about: string; address: string; where: string; meals: string; closed: string; site: string; photos: [number, string][];
}
export const PLACES: readonly Place[] = [
  { name: 'Ristorante Lumen', at: [424, 440], score: '4.7', reviews: '318', kind: 'Italian', price: '€€', until: '23:00', walk: 6, about: 'Hand-made pasta, a terrace near the river, and a wine list from small Italian growers.',
    address: 'Via Giulia', where: 'Two minutes from Ponte Sisto', meals: 'Lunch 12:00 to 15:00', closed: 'Dinner 19:00 to 23:00, closed on Mondays', site: 'ristorantelumen.example',
    photos: [[42, 'A long wooden table by the window'], [882, 'Coffee on the terrace'], [674, 'Grapes from the grower'], [766, 'The coffee beans']] },
  { name: 'La Vecchia Torre', at: [262, 350], score: '4.4', reviews: '204', kind: 'Grill', price: '€€€', until: '22:30', walk: 9, about: 'Meat and vegetables over a wood fire, in the ground floor of the old watchtower.',
    address: 'Lungotevere dei Tebaldi', where: 'Above the river', meals: 'Dinner 18:30 to 22:30', closed: 'Closed on Sundays', site: 'vecchiatorre.example',
    photos: [[23, 'Forks laid on a dark table'], [75, 'Vines on the slope'], [42, 'The long table']] },
  { name: 'Pizzeria Nove', at: [340, 236], score: '4.8', reviews: '541', kind: 'Pizza', price: '€', until: '23:30', walk: 14, about: 'Nine pizzas, one oven, no bookings after nine. The queue moves fast.',
    address: 'Parione', where: 'Behind the Chiesa Nuova', meals: 'Open 12:00 to 23:30', closed: 'Every day', site: 'pizzerianove.example',
    photos: [[163, 'Tables in the lane'], [882, 'Coffee after a pizza'], [1080, 'Strawberries for dessert'], [766, 'Beans, roasted next door']] },
  { name: 'Osteria Ponte', at: [304, 620], score: '4.5', reviews: '167', kind: 'Seafood', price: '€€', opens: '19:00', walk: 11, about: 'What the boats brought in this morning, written on the wall by noon.',
    address: 'Trastevere', where: 'Beside Piazza Trilussa', meals: 'Dinner 19:00 to 23:00', closed: 'Closed on Tuesdays', site: 'osteriaponte.example',
    photos: [[75, 'White grapes, for the house wine'], [42, 'Tables by the window'], [23, 'Forks, ready for dinner']] },
  { name: 'Forno Aurora', at: [556, 384], score: '4.6', reviews: '389', kind: 'Bakery', price: '€', until: '19:00', walk: 4, about: 'Bread from five in the morning, focaccia at eleven, and coffee all day.',
    address: 'Regola', where: 'Around the corner from Campo de’ Fiori', meals: 'Open 6:00 to 19:00', closed: 'Closed on Sundays', site: 'fornoaurora.example',
    photos: [[999, 'A fig tart, still warm'], [766, 'Coffee beans'], [429, 'Raspberries for the tarts'], [312, 'Honey, by the spoon']] },
  { name: 'Trattoria Tigli', at: [226, 566], score: '4.2', reviews: '96', kind: 'Vegetarian', price: '€€', opens: '18:30', walk: 3, about: 'A short menu that follows the market, under the lime trees when it is warm.',
    address: 'Via Corsini', where: 'Between two gardens', meals: 'Dinner 18:30 to 22:00', closed: 'Closed on Mondays', site: 'trattoriatigli.example',
    photos: [[1080, 'Strawberries from the market'], [674, 'Grapes, just picked'], [882, 'Coffee outside']] },
];
export const ratingOf = (place: Place) => `${place.score} · ${place.reviews} reviews · ${place.kind} · ${place.price}`;
export const hoursOf = (place: Place) => `${place.until ? `Open until ${place.until}` : `Opens at ${place.opens}`} · ${place.walk} min walk`;
export const detailsOf = (place: Place): [string, string, keyof typeof symbols][] => [[place.address, place.where, 'explore'], [place.meals, place.closed, 'schedule'], [place.site, 'Menu and bookings', 'language']];
export const PLACE_ACTIONS = [['filled', 'schedule', 'Book'], ['tonal', 'nearMe', 'Directions'], ['tonal', 'share', 'Share']] as const;
/** The sheet's content; the browser gives its photos their local files. */
export const placeSheet = (place: Place, file = (url: string) => url) => `<p class="property-sheet__text property-place__rating"><span class="property-symbol">${symbols.star}</span><span>${ratingOf(place)}</span></p><p class="property-sheet__text">${hoursOf(place)}</p>`
  + `<div class="property-map__actions">${PLACE_ACTIONS.map(([variant, icon, text]) => m('button', { variant, icon: symbols[icon] }, text)).join('')}</div>`
  // The width the server lays the photos out for: the phone's, edge to edge over the sheet's 24px.
  + m('carousel', { class: 'property-place__photos', style: 'width: 427px; max-width: calc(100% + 48px)', 'item-width': 160, padding: 24, 'corner-radius': 16, 'aria-label': `Photos of ${place.name}` },
    place.photos.map(([id, alt]) => m('carousel-item', { src: file(`https://picsum.photos/id/${id}/320/240`), alt })).join(''))
  + `<p class="property-sheet__text">${place.about}</p>`
  + m('list', { 'aria-label': 'Details', selection: 'none', class: 'property-sheet-list property-place__details' }, detailsOf(place).map(([headline, supporting, icon]) => m('list-item', { headline, 'supporting-text': supporting, 'leading-icon': symbols[icon] })).join(''));
