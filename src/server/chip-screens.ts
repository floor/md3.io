// The chips page's app at a glance: a town's restaurants on material's list-detail scaffold, which shows the list alone on
// a phone and both on a tablet, held upright too (M3's two panes start at 840px). The chips are the page's own, written with their code: the filters leave the places that
// fit them all, and the assist chips are what can be done with the one open. What a press does is in
// src/client/catalog/chip-app.ts, and in data/scenes as the reader copies it.
import { renderScaffold } from 'material/components/scaffold/server';
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { PLACES, hoursOf, ratingOf, type Place } from '../shared/town-places';
import { appBar } from './app-screen';
import { scaffoldStyles } from './element-styles';

/** What each filter asks of a place, by its chip's value. */
const FITS: Record<string, (place: Place) => boolean> = { open: place => !!place.until, near: place => place.walk < 10, top: place => Number(place.score) >= 4.5, low: place => place.price === '€' };
const fitsOf = (place: Place) => Object.keys(FITS).filter(name => FITS[name]!(place)).join(' ');

const row = (place: Place) => m('list-item', { value: place.name, headline: place.name, 'supporting-text': `${place.kind} · ${place.price} · ${place.walk} min walk`, 'trailing-text': place.score, 'leading-image': `https://picsum.photos/id/${place.photos[0]![0]}/112/112`, 'data-fits': fitsOf(place) });
const about = (place: Place, at: number) => `<div data-place="${place.name}" data-way="${place.walk} minutes on foot: ${place.where}"${at ? ' hidden' : ''}><img src="https://picsum.photos/id/${place.photos[0]![0]}/824/330" alt="${place.photos[0]![1]}" width="824" height="330" loading="lazy">`
  + `<p class="property-eats__name">${place.name}</p><p>${ratingOf(place)}</p><p>${hoursOf(place)}</p><p class="property-eats__about">${place.about}</p></div>`;

/** `filters` and `actions` are the page's chips; a filter chosen as the page opens has its rows left out already. */
export const eatsApp = (filters: string, actions: string, chosen: readonly string[]): string => {
  const left = PLACES.filter(place => chosen.every(name => FITS[name]!(place)));
  const others = PLACES.filter(place => !left.includes(place));
  return `<div class="property-app property-app--scaffold property-app--eats" data-playground-set data-eats-app>${renderScaffold({ layout: 'list-detail', 'two-pane-min-width': 700, 'list-label': 'Restaurants', 'detail-label': 'Restaurant' },
    appBar('Restaurants', undefined, [['search', 'Search'], ['moreVert', 'More options']])
    + `<div slot="list" class="property-eats__list">${filters.replace('<m-chips', '<m-chips data-eats-filters')}<p class="property-eats__count" role="status" data-eats-count>${left.length} of ${PLACES.length} places</p>`
    + `${m('list', { 'aria-label': 'Restaurants', selection: 'single' }, left.map(row).join(''))}<template data-eats-left>${others.map(row).join('')}</template></div>`
    + `<div slot="detail" class="property-eats__detail">${m('icon-button', { variant: 'tonal', icon: symbols.arrowBack, 'icon-directional': true, 'aria-label': 'All restaurants', 'data-eats-back': true })}${PLACES.map(about).join('')}`
    + `${actions.replace('<m-chips', '<m-chips data-eats-actions')}<p class="property-eats__done" role="status" data-eats-done></p></div>`, scaffoldStyles)}</div>`;
};
