// The split button's two apps: a shop, after M3's product page, and a walk through Rome, after its place on a map
// (https://m3.material.io/components/split-button/guidelines, captured 2026-12-17). The button is the page's own, written
// with its code. What a press does is in data/scenes/fill-cart.js and data/scenes/walk-there.js.
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { PLACES } from '../shared/town-places';
import { appBar, appScreen } from './app-screen';
import { image } from './control-screens';
import { DRAWINGS } from './drawings';
import { townCredit, townMap, townPin, townSpot } from './town-map';

const save = (name: string) => m('icon-button', { variant: 'tonal', size: 'm', toggle: true, icon: symbols.bookmark, 'selected-icon': symbols.bookmarkFill, 'aria-label': name });

/** A bag of coffee to buy, and the other ways to have it. */
export const shopApp = (cart: string): string => `<div class="property-app property-app--scaffold property-shop" data-playground-set data-shop-app>${appScreen({ top: appBar('Coffee', ['arrowBack', 'Back to the shop'], [['search', 'Search']]),
  main: `<div class="property-shop__item">${image(766, 760, 520, 'Roasted coffee beans')}<div class="property-shop__name"><p>Guji, whole beans</p><p>€14</p></div>`
    + `<p>250 g, with notes of peach and bergamot</p>${cart}<p role="status" data-said>Roasted on Monday, with you by Thursday</p></div>` })}</div>`;

const { name, at } = PLACES.find(place => place.name === 'Osteria Ponte')!;
/** The way to a table: along Via Giulia and over Ponte Sisto, drawn on the town's own streets (assets/playground/rome-walk.svg). */
export const walkApp = (start: string): string => `<div class="property-app property-app--scaffold property-walk" data-playground-set data-walk-app>${appScreen({ top: appBar(name, ['arrowBack', 'Back to the places'], [['share', 'Share']]),
  main: `<div class="property-walk__map"><div class="property-town">${townMap}<div class="property-walk__way" data-way aria-hidden="true">${DRAWINGS['rome-walk']}</div>`
    + `<span class="property-town__marker" style="${townSpot(at)}" aria-hidden="true">${townPin(symbols.restaurant)}</span></div>${townCredit}`
    + `${m('card', { variant: 'elevated' }, `<div class="property-walk__about"><div><p data-left>9 min</p><p data-far>700 m</p></div><p role="status" data-said>On foot, over Ponte Sisto</p></div>`
    + `<div class="property-walk__actions" data-state="ready">${start}${save(`Save ${name}`)}</div><div class="property-walk__actions" data-state="walking" hidden>${m('button', { variant: 'tonal', size: 'm' }, 'End the walk')}</div>`)}</div>` })}</div>`;
