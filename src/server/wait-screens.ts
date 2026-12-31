// The apps the loading indicator's and the progress page show in a device stage: something that takes a moment, then its
// result. What a press does, and how long each takes, is in src/client/catalog/wait-app.ts. Which indicator, and where it
// stands, follow https://m3.material.io/components/loading-indicator/guidelines and
// https://m3.material.io/components/progress-indicators/guidelines (read 2026-12-26): a loading indicator from 200ms to 5s,
// a progress indicator past that; one for a group, not one for each of its items, unless each is started on its own.
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { townCredit, townMap } from './town-map';
import { appBar, appScreen } from './app-screen';
import { RECIPES } from './search-screens';

type Icon = keyof typeof symbols;
/** The app, by its name in wait-app.ts; `over`: what floats over its screen. */
const app = (name: string, screen: string, over = '') => `<div class="property-app property-app--scaffold property-app--wait" data-wait-app="${name}">${screen}${over}</div>`;
/** A part of the screen that shows in one state only. */
const state = (name: string, markup: string, shown = false, rest = '') => `<div data-state="${name}"${rest}${shown ? '' : ' hidden'}>${markup}</div>`;
const button = (text: string, does: string, variant = 'text', rest: Record<string, string | boolean> = {}) => m('button', { variant, 'data-does': does, ...rest }, text);
const title = (text: string, rest = '') => `<p class="property-wait__title"${rest}>${text}</p>`;
const line = (text: string, rest = '') => `<p class="property-wait__text"${rest}>${text}</p>`;
const refresh: [Icon, string, Record<string, unknown>] = ['refresh', 'Refresh', { 'data-does': 'start' }];
const image = (id: number, width: number, height: number, alt: string) => `<img src="https://picsum.photos/id/${id}/${width}/${height}" alt="${alt}" width="${width}" height="${height}">`;

const FINDS = [[429, 'Red fruit in a white bowl', 'Raspberries', 'Rubus idaeus, at their best in July'], [766, 'Dark brown beans, close up', 'Coffee beans', 'The seeds of a red cherry, roasted'], [1080, 'Red fruit in green baskets', 'Strawberries', 'Fragaria × ananassa, at their best in June']] as const;
/** A photo, and what is on it: the indicator over the photo, on its container, until the answer comes. */
const lookApp = (indicator: string) => app('look', appScreen({ top: appBar('What is it?'), main: `<div class="property-look"><div class="property-look__view">`
  + FINDS.map(([id, alt, name, about], index) => `<img src="https://picsum.photos/id/${id}/640/640" alt="${alt}" width="640" height="640" data-look="${name}" data-about="${about}"${index ? ' hidden' : ''}>`).join('')
  + state('wait', indicator, true, ' class="property-look__over"') + '</div>'
  + `<div role="status">${title('Looking at your photo', ' data-found')}${line('It takes a moment', ' data-says')}</div>`
  + state('wait', button('Cancel', 'cancel', 'outlined'), true) + state('done', button('Another photo', 'other', 'tonal')) + state('off', button('Look it up', 'start', 'filled'))
  + '</div>' }));

const TABLES = [['Ristorante Lumen', 'Italian, 400 m', '19:30', 835], ['The Old Mill', 'Grill, 1.2 km', '20:00', 292], ['Chez Mado', 'French, 650 m', 'Full', 999], ['Kaze', 'Japanese, 900 m', '19:15', 326], ['Green Fork', 'Vegetarian, 300 m', '20:45', 627], ['Taverna Eleni', 'Greek, 1.5 km', '19:00', 49], ['Casa Pilar', 'Tapas, 750 m', 'Full', 488], ['The Pantry', 'Bistro, 1 km', '20:15', 42], ['Saffron', 'Indian, 1.1 km', '19:45', 312], ['Harbour House', 'Seafood, 2 km', '21:00', 1050]] as const;
/** Tables tonight, read again from the app bar: the indicator over the list, on its container. */
const tablesApp = (indicator: string) => app('tables', appScreen({ top: appBar('Tables tonight', undefined, [refresh]),
  main: m('list', { 'aria-label': 'Tables tonight', selection: 'none' }, TABLES.map(([headline, text, time, id]) => m('list-item', { value: headline, headline, 'supporting-text': text, 'trailing-text': time, 'leading-image': `https://picsum.photos/id/${id}/112/112` })).join('')) }),
state('wait', indicator, true, ' class="property-wait__over"'));

/** The recipes that fill the screen; the rest come where the indicator is, once the list's end is reached. */
const FIRST = 9;
const recipe = ([headline, text, time, id]: (typeof RECIPES)[number]) => m('list-item', { value: headline, headline, 'supporting-text': `${text} · ${time}`, 'leading-image': `https://picsum.photos/id/${id}/112/112` });
const recipesApp = (indicator: string) => app('recipes', appScreen({ top: appBar('Recipes'),
  main: m('list', { 'aria-label': 'Recipes', selection: 'none' }, RECIPES.slice(0, FIRST).map(recipe).join(''))
    + state('wait', indicator, true, ' class="property-wait__more"') + state('done', line(`All ${RECIPES.length} recipes`) + button('Start again', 'start'), false, ' class="property-wait__more"') }),
`<template data-more>${RECIPES.slice(FIRST).map(recipe).join('')}</template>`);

const ALBUMS: readonly (readonly [string, Icon, readonly (readonly [number, string])[]])[] = [
  ['Lake', 'landscape', [[1011, 'A canoe on a turquoise lake'], [873, 'A lake between snowy mountains'], [1015, 'A fjord seen from its cliff'], [1043, 'A river under tall pines'], [412, 'Trees reflected in still water'], [871, 'A blue cove between rocks'], [1051, 'A wooden jetty on a misty lake'], [482, 'A road above a fjord'], [588, 'A pier at dusk'], [1050, 'Rocks along a green sea'], [512, 'Bathers in a steaming pool'], [1018, 'Green hills under low clouds']]],
  ['Forest', 'forest', [[634, 'Pines in the mist'], [919, 'Tall straight trunks'], [1039, 'A waterfall in a green valley'], [977, 'A mushroom in the moss'], [353, 'A dark hill under low clouds'], [803, 'Young leaves on a mossy branch'], [630, 'Fir trees against a white sky'], [876, 'Sun over the treetops'], [216, 'A stony path through the grass'], [10, 'Trees in front of a wide bay'], [1021, 'Trees in thick fog'], [567, 'Leaves in a soft light']]],
  ['City', 'explore', [[1067, 'A city at sunset, from above'], [57, 'An empty street between brick houses'], [670, 'A red tram in a busy street'], [520, 'A bridge at the end of a street'], [522, 'A green avenue between towers'], [690, 'A red bus at a crossing'], [898, 'A tower in the evening'], [122, 'A river and its lights at night'], [1076, 'The corner of a glass building'], [428, 'A bicycle by a yellow house'], [84, 'A lit bridge at night'], [134, 'Iron beams against the sky']]],
];
/** Albums on a tablet: the one opened loads in the middle of its page, larger as the page is. */
const albumsApp = (indicator: string) => app('albums', appScreen({ top: appBar(ALBUMS[0]![0]),
  leading: m('navigation-rail', { value: ALBUMS[0]![0], 'aria-label': 'Albums', 'no-toggle': true, 'data-albums': true }, ALBUMS.map(([name, icon]) => m('navigation-rail-item', { value: name, icon: symbols[icon] }, name)).join('')),
  main: `<div class="property-wait">${state('wait', indicator, true)}</div>`
    + ALBUMS.map(([name, , photos]) => `<div class="property-saved__grid" data-album="${name}" hidden>${photos.map(([id, alt]) => image(id, 320, 320, alt)).join('')}</div>`).join('') }));

const PHOTOS = [[1011, 'A canoe on a turquoise lake'], [1015, 'A fjord seen from its cliff'], [1018, 'Green mountains under clouds'], [1043, 'A river under tall pines'], [1016, 'A red canyon at dusk'], [1036, 'Yellow tents in the snow']] as const;
/** Photos sent together, one indicator for all of them; each shows in full once it is sent. */
const photosApp = (progress: string) => app('photos', appScreen({ top: appBar('Saturday at the lake'), main: '<div class="property-task">'
  + title(`Uploading ${PHOTOS.length} photos`, ' data-task') + line('', ' data-left') + progress
  + `<div class="property-task__actions">${button('Cancel', 'cancel') + button('Pause', 'pause', 'tonal')}</div>`
  + `<div class="property-task__photos">${PHOTOS.map(([id, alt]) => image(id, 320, 320, alt)).join('')}</div></div>` }));

const PARTS = [['Streets and squares', 64, 'layers'], ['Restaurants and cafés', 28, 'restaurant'], ['Museums and churches', 22, 'museum'], ['Directions on foot', 17, 'nearMe'], ['Photos', 41, 'photoLibrary']] as const;
/** A city's map kept for later: its drawing shows as it comes down, and the city's other parts wait their turn. */
const mapsApp = (progress: string) => app('maps', appScreen({ top: appBar('Rome, offline'), main: `<div class="property-offline"><div class="property-town" data-map aria-hidden="true">${townMap}</div>${townCredit}</div><div class="property-task">`
  + title(PARTS[0][0], ' data-task') + line('46 of 64 MB', ' data-left') + progress
  + `<div class="property-task__actions">${button('Skip', 'cancel') + button('Pause', 'pause', 'tonal')}</div></div>`
  + m('list', { 'aria-label': 'What the map holds', selection: 'none' }, PARTS.map(([part, size, icon], index) => m('list-item', { value: part, headline: part, 'supporting-text': `${size} MB · ${index ? 'Waiting' : 'Downloading'}`, 'leading-icon': symbols[icon], 'data-size': String(size) })).join('')) }));

const EPISODES = [['The quiet harbour', '32 min'], ['Letters from the north', '41 min'], ['A field guide to rain', '28 min'], ['The last ferry', '37 min'], ['How bread rises', '24 min'], ['The lighthouse keeper', '45 min'], ['Night trains', '39 min'], ['Mapping the reef', '33 min'], ['The orchard', '29 min'], ['Snow days', '36 min']] as const;
/** Episodes downloaded one by one, each from its row: a circle around the button that stops it. The first is under way. */
const episodesApp = (progress: string) => app('episodes', appScreen({ top: appBar('Slow mornings'),
  main: m('list', { 'aria-label': 'Episodes', selection: 'none' }, EPISODES.map(([headline, length], index) => m('list-item', { value: headline, headline, 'supporting-text': index ? length : `${length} · Downloading`, 'data-length': length, 'leading-icon': symbols.podcasts },
    `<span slot="trailing" style="display:grid;place-items:center;width:48px;height:48px">${index ? '' : progress.replace('<m-progress', '<m-progress style="grid-area:1/1"')}`
    + `${m('icon-button', { style: 'grid-area:1/1', icon: symbols[index ? 'download' : 'close'], 'aria-label': `${index ? 'Download' : 'Stop'} ${headline}`, 'data-row': headline, 'data-does': 'download' })}</span>`)).join('')) }));

/** A page: at its top edge, first that it loads, then how far it is. */
const articleApp = (progress: string) => app('article', appScreen({ top: appBar('Field notes', undefined, [refresh]), main: `<div class="property-wait__edge">${progress}</div>`
  + `<article class="property-article-page" data-page hidden><p class="property-wait__title">A week on the lake</p>${image(1015, 960, 420, 'A fjord seen from its cliff')}`
  + '<p>We left the car where the road ends and carried the boats the last stretch. The water was so still that the first stroke of the paddle felt like a rude remark.</p><p>By noon the wind had found us. We stayed close to the shore, counted herons, and stopped where the trees come down to the stones.</p></article>' }));

export const WAIT_APPS = { look: lookApp, tables: tablesApp, recipes: recipesApp, albums: albumsApp, photos: photosApp, maps: mapsApp, episodes: episodesApp, article: articleApp } satisfies Record<string, (indicator: string) => string>;
