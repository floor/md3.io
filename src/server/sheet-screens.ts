// The apps behind the sheets in a device stage: a map with a restaurant's bottom sheet, a photo with its actions, and a
// stays search with its filters in a side sheet. Each sheet's content is here twice, as the figure draws it and as its
// code writes it, so the code stays what the figure shows (the owner, 2026-11-28).
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appScreen } from './app-screen';
import { detailsOf, hoursOf, PLACE_ACTIONS, PLACES, placeSheet, ratingOf, type Place } from '../shared/town-places';
import { TOWN, townCredit, townMap } from './town-map';
import { STAY_FILTERS, STAYS, STAYS_CHOSEN, staysCount, stayShown } from '../shared/stays';

const photo = (id: number, width: number, height: number, alt = '') => `<img src="https://picsum.photos/id/${id}/${width}/${height}" alt="${escape(alt)}" width="${width}" height="${height}">`;
/** The app and its sheet in the stage's window. The sheet floats over the scaffold, as material's guide asks; the window
 * holds it, as material fixes it to the nearest transformed box. */
const app = (name: string, page: string, modal: boolean, sheet: string, top = '') =>
  `<div class="property-app property-app--scaffold property-app--sheet property-app--${name}">${appScreen({ top, main: page })}${modal ? '<div class="property-sheet-scrim" data-playground-scrim aria-hidden="true"></div>' : ''}${sheet}</div>`;

const bar = (headline: string, leading: readonly [keyof typeof symbols, string], action?: readonly [keyof typeof symbols, string]) => m('app-bar', { slot: 'top', type: 'small', headline, 'no-scroll': true },
  m('icon-button', { slot: 'leading', icon: symbols[leading[0]], 'aria-label': leading[1] }) + (action ? m('icon-button', { slot: 'trailing', icon: symbols[action[0]], 'aria-label': action[1], 'data-catalog-open': 'side-sheet' }) : ''));

// Rome's map (town-map.ts) and the invented restaurants found on it: a marker brings its restaurant into the sheet, and the
// chips leave the ones that fit (src/client/catalog/bottom-sheet.ts).
const FIRST = PLACES[0]!;
export const PLACE_CODE = `<div><p>${ratingOf(FIRST)}</p><p>${hoursOf(FIRST)}</p><div>${PLACE_ACTIONS.map(([variant, , text]) => `<m-button variant="${variant}">${text}</m-button>`).join('')}</div>`
  + `<p>${FIRST.about}</p><m-list>${detailsOf(FIRST).map(([headline, supporting]) => `<m-list-item headline="${headline}" supporting-text="${supporting}"></m-list-item>`).join('')}</m-list></div>`;
// A marker is a button of the map's own, which material has none for: a pin with its name, its tip on the place.
const marker = (place: Place, index: number) => `<button type="button" class="property-town__marker" style="left:${place.at[0] / TOWN.width * 100}%;top:${place.at[1] / TOWN.height * 100}%" data-place="${index}" data-fits="${[place.until && 'open', Number(place.score) >= 4.5 && 'top', place.price === '€' && 'budget'].filter(Boolean).join(' ')}" aria-pressed="${index === 0}" aria-label="${place.name}, ${place.kind}, rated ${place.score}">`
  + `<span class="property-town__pin" aria-hidden="true"><svg viewBox="0 0 28 36"><path d="M14 36C10 28 1 22 1 13.5a13 13 0 0 1 26 0C27 22 18 28 14 36Z"/></svg>${symbols.restaurant}</span><span class="property-town__name" aria-hidden="true">${place.name}</span></button>`;
const mapPage = `<div class="property-map-page"><div class="property-town">${townMap}<div role="group" aria-label="Restaurants on the map">${PLACES.map(marker).join('')}</div></div><div class="property-map-page__chips">${m('chips', { 'aria-label': 'Restaurants that are', 'data-map-filters': true },
  ([['open', 'schedule', 'Open now'], ['top', 'star', 'Top rated'], ['budget', 'payments', 'Budget']] as const).map(([value, icon, text]) => m('chip', { variant: 'filter', value, icon: symbols[icon] }, text)).join(''))}</div>${townCredit}</div>`;
export const mapApp = (modal: boolean, sheet: (content: string) => string) => app('map', mapPage, modal, sheet(placeSheet(FIRST)));

// Actions in a sheet: rows a press runs, each its own rounded tile; the sheet closes (src/client/catalog/bottom-sheet.ts).
const actionList = (label: string, rows: readonly (readonly [string, keyof typeof symbols])[]) => m('list', { 'aria-label': label, variant: 'segmented', tone: 'surface-container', class: 'property-sheet-rows', 'data-sheet-actions': true },
  rows.map(([headline, icon]) => m('list-item', { headline, 'leading-icon': symbols[icon] })).join(''));
const actionCode = (rows: readonly (readonly [string, string])[]) => `<m-list variant="segmented" tone="surface-container">${rows.map(([headline]) => `<m-list-item headline="${headline}"></m-list-item>`).join('')}</m-list>`;

// A song playing, and its actions under its name.
const SONG_ACTIONS = [['Add to playlist', 'playlistAdd'], ['Go to album', 'album'], ['Go to artist', 'personSearch'], ['Sleep timer', 'bedtime']] as const;
export const SONG_CODE = `<div><m-list selection="none"><m-list-item headline="Northbound" supporting-text="Ada Vale"></m-list-item></m-list><m-divider></m-divider>${actionCode(SONG_ACTIONS)}</div>`;
export const songApp = (modal: boolean, sheet: (content: string) => string) => app('song',
  `<div class="property-song">${photo(1016, 480, 480, 'The album Northern line')}<p class="property-song__title">Northbound</p><p>Ada Vale · Northern line</p>${m('progress', { value: 38, 'aria-label': 'Northbound, 1:26 of 3:46' })}<div class="property-song__controls">`
  + `${m('icon-button', { icon: symbols.skipPrevious, 'aria-label': 'Previous' })}${m('icon-button', { variant: 'filled', size: 'm', icon: symbols.pause, 'aria-label': 'Pause' })}${m('icon-button', { icon: symbols.skipNext, 'aria-label': 'Next' })}${m('icon-button', { icon: symbols.moreVert, 'aria-label': 'Song actions', 'data-catalog-open': 'bottom-sheet' })}</div></div>`,
  modal, sheet(m('list', { 'aria-label': 'Song', selection: 'none', class: 'property-sheet-list' }, m('list-item', { headline: 'Northbound', 'supporting-text': 'Ada Vale', 'leading-image': 'https://picsum.photos/id/1016/112/112', 'trailing-text': '3:46' }))
    + m('divider', { class: 'property-sheet-divider' }) + actionList('Song actions', SONG_ACTIONS)), bar('Now playing', ['arrowBack', 'Back']));

// A photo open in a gallery, and what can be done with it.
const photoPage = (id: number, alt: string) => `<div class="property-photo-page">${photo(id, 800, 960, alt)}<div class="property-photo-page__bar">${m('icon-button', { icon: symbols.arrowBack, 'aria-label': 'Back' })}<span></span>${m('icon-button', { icon: symbols.heart, 'aria-label': 'Favorite' })}${m('icon-button', { icon: symbols.moreVert, 'aria-label': 'Photo actions', 'data-catalog-open': 'bottom-sheet' })}</div></div>`;
// Sharing it: actions in a row of icon buttons, then people to choose, and a button that says how many.
const SHARE_ACTIONS = [['Copy', 'contentCopy'], ['Edit', 'edit'], ['Archive', 'archive'], ['Delete', 'delete']] as const;
const SHARE_PEOPLE = ['Ada', 'Sam', 'Lee', 'Rosa', 'Tom'];
const shareSheet = `<div class="property-sheet-actions" role="group" aria-label="Actions">${SHARE_ACTIONS.map(([label, icon]) => `<div>${m('icon-button', { variant: 'tonal', icon: symbols[icon], 'aria-label': label, 'data-sheet-close': true })}<span aria-hidden="true">${label}</span></div>`).join('')}</div>`
  + `${m('divider', { class: 'property-sheet-divider' })}<p class="property-sheet-label">Send to</p>${m('chips', { 'aria-label': 'Send to', 'data-sheet-people': true }, SHARE_PEOPLE.map((name, index) => m('chip', { variant: 'filter', value: name, selected: index < 2 }, name)).join(''))}`
  + `<div class="property-sheet-send">${m('button', { variant: 'filled', icon: symbols.send, 'data-sheet-send': true, 'data-sheet-close': true }, 'Send to 2')}</div>`;
export const SHARE_CODE = `<div>${SHARE_ACTIONS.map(([label]) => `<m-icon-button variant="tonal" aria-label="${label}"></m-icon-button>`).join('')}<m-divider></m-divider><p>Send to</p><m-chips aria-label="Send to">${SHARE_PEOPLE.map((name, index) => `<m-chip variant="filter" value="${name}"${index < 2 ? ' selected=""' : ''}>${name}</m-chip>`).join('')}</m-chips><m-button variant="filled">Send to 2</m-button></div>`;
export const shareApp = (modal: boolean, sheet: (content: string) => string) => app('photo', photoPage(1011, 'A canoe on a mountain lake'), modal, sheet(shareSheet));
const PHOTO_ACTIONS = [['Share', 'share'], ['Get link', 'link'], ['Add to album', 'photoLibrary'], ['Edit', 'edit'], ['Download', 'download'], ['Move to trash', 'delete']] as const;
export const PHOTO_CODE = `<div>${actionCode(PHOTO_ACTIONS)}</div>`;
export const photoApp = (modal: boolean, sheet: (content: string) => string) => app('photo', photoPage(871, 'A cove seen from inside a cave'), modal, sheet(actionList('Photo actions', PHOTO_ACTIONS)));

// Places to stay, and the filters that narrow them: tick one and the page follows (src/client/catalog/side-sheet.ts).
// The places as cards, or as a list whose rows can be chosen.
const stayCards = `<div class="property-stays__grid">${STAYS.map((stay, index) => m('card', { variant: 'filled', class: 'property-stay', 'data-stay': index, hidden: !stayShown(stay, STAYS_CHOSEN) },
  `<div slot="media">${photo(stay.photo, 480, 300, `${stay.name}, ${stay.place}`)}</div><div class="property-stay__text"><strong>${stay.name}</strong><span>${stay.place}</span><span>€${stay.price} a night</span></div>`)).join('')}</div>`;
const stayRow = (stay: (typeof STAYS)[number], index: number) => m('list-item', { headline: stay.name, 'supporting-text': stay.place, 'leading-image': `https://picsum.photos/id/${stay.photo}/112/112`, 'trailing-text': `€${stay.price}`, 'data-stay': index });
// The rows the first choice leaves out wait in a template: a list shows every row it holds.
const stayList = m('list', { 'aria-label': 'Places to stay', variant: 'segmented', tone: 'surface-container', class: 'property-stays__list' }, STAYS.map((stay, index) => stayShown(stay, STAYS_CHOSEN) ? stayRow(stay, index) : '').join(''))
  + `<template data-stays-left>${STAYS.map((stay, index) => stayShown(stay, STAYS_CHOSEN) ? '' : stayRow(stay, index)).join('')}</template>`;
const staysPage = (places: string) => `<div class="property-stays"><p class="property-stays__count" data-stays-count role="status">${staysCount(STAYS.filter(stay => stayShown(stay, STAYS_CHOSEN)).length)}</p>${places}</div>`;
// Over the page, a button says what the choice leaves, and closes the sheet to show it.
const shownFirst = STAYS.filter(stay => stayShown(stay, STAYS_CHOSEN)).length;
const staysFilters = (modal: boolean) => `<div class="property-stays__filters" data-stays-filters>${STAY_FILTERS.map(({ title, options }) => `<div role="group" aria-label="${title}"><p class="property-sheet-label">${title}</p>${options.map(option => m('checkbox', { value: option, checked: STAYS_CHOSEN.includes(option) }, option)).join('')}</div>`).join(m('divider'))}`
  + `<div class="property-stays__actions">${modal ? m('button', { variant: 'filled', 'data-stays-show': true }, `Show ${shownFirst} places`) : ''}${m('button', { variant: 'text', 'data-stays-clear': true }, 'Clear all')}</div></div>`;
export const staysCode = (modal: boolean) => `<div>${STAY_FILTERS.map(({ title, options }) => `<p>${title}</p>${options.map(option => `<m-checkbox value="${option}"${STAYS_CHOSEN.includes(option) ? ' checked=""' : ''}>${option}</m-checkbox>`).join('')}`).join('<m-divider></m-divider>')}${modal ? `<m-button variant="filled">Show ${shownFirst} places</m-button>` : ''}<m-button variant="text">Clear all</m-button></div>`;
export const staysApp = (modal: boolean, list: boolean, sheet: (content: string) => string) => app(`stays ${modal ? 'property-app--modal' : 'property-app--beside'}`, staysPage(list ? stayList : stayCards), modal, sheet(staysFilters(modal)), bar('Stays', ['arrowBack', 'Back'], ['filterList', 'Filters']));

// A photo and its information, in a sheet beside it: its caption, which the photo's bar follows as it is typed, and the
// albums it is in, each ticked or not.
const CAPTION = 'Festival concert';
const ALBUMS: [string, string, number][] = [['On stage', '64 photos', 452], ['Summer nights', '378 photos', 407], ['City weekends', '91 photos', 122]];
const PHOTO_FACTS: [string, string, keyof typeof symbols][] = [['Saturday, 21:48', '12 July', 'calendarToday'], ['Riverside stage', 'Lyon', 'explore'], ['4032 × 3024', '3.2 MB', 'image']];
const album = ([name, count, id]: (typeof ALBUMS)[number], index: number) => ({ value: name, headline: name, 'supporting-text': count, 'leading-image': `https://picsum.photos/id/${id}/112/112`, selected: index === 0 });
const infoSheet = `<div class="property-side-content" data-photo-info>${m('text-field', { label: 'Caption', value: CAPTION })}<p class="property-sheet-label">Albums</p>${m('list', { 'aria-label': 'Albums', selection: 'multiple', variant: 'segmented', tone: 'surface-container' }, ALBUMS.map((entry, index) => m('list-item', album(entry, index))).join(''))}`
  + `<p class="property-sheet-label">Details</p>${m('list', { 'aria-label': 'Details', selection: 'none' }, PHOTO_FACTS.map(([headline, text, icon]) => m('list-item', { headline, 'supporting-text': text, 'leading-icon': symbols[icon] })).join(''))}</div>`;
export const INFO_CODE = `<div><m-text-field label="Caption" value="${CAPTION}"></m-text-field><p>Albums</p><m-list aria-label="Albums" selection="multiple" variant="segmented">${ALBUMS.map(([name, count], index) => `<m-list-item value="${name}" headline="${name}" supporting-text="${count}"${index === 0 ? ' selected=""' : ''}></m-list-item>`).join('')}</m-list><p>Details</p><m-list aria-label="Details" selection="none">${PHOTO_FACTS.map(([headline, text]) => `<m-list-item headline="${headline}" supporting-text="${text}"></m-list-item>`).join('')}</m-list></div>`;
export const infoApp = (sheet: (content: string) => string) => app('photo-info property-app--beside', `<div class="property-photo-page">${photo(158, 800, 960, 'A crowd before a lit stage')}<div class="property-photo-page__bar">${m('icon-button', { icon: symbols.arrowBack, 'aria-label': 'Back' })}<span data-photo-caption>${CAPTION}</span>${m('icon-button', { icon: symbols.heart, 'aria-label': 'Favorite' })}${m('icon-button', { icon: symbols.image, 'aria-label': 'Photo information', 'data-catalog-open': 'side-sheet' })}</div></div>`, false, sheet(infoSheet));

// A mail app's settings, form controls in a sheet: the density chosen is the list's at once (side-sheet.ts).
const MAILS: [string, string, string, string][] = [['Ada Vale', 'Pre-sale tickets for Friday', 'AV', '14:35'], ['Sam Ortiz', 'Photos from the lake', 'SO', '11:02'], ['Rosa Lind', 'Dinner on Saturday?', 'RL', '9:47'], ['City library', 'Two books are due back', 'CL', 'Mon'], ['Tom Reyes', 'New draft of the plan', 'TR', 'Mon'], ['Night trains', 'Your seat to Vienna', 'NT', 'Sun'], ['Lee Park', 'Lemon and yogurt cake', 'LP', 'Sun'], ['Garden club', 'Seeds to swap in spring', 'GC', 'Sat']];
const DENSITIES = ['Default', 'Comfortable', 'Compact'];
const settingsSheet = `<div class="property-side-content" data-mail-settings><p class="property-sheet-label">Density</p>${m('radios', { value: 'default', 'aria-label': 'Density' }, DENSITIES.map(name => m('radio', { value: name.toLowerCase() }, name)).join(''))}${m('divider')}<p class="property-sheet-label">Inbox</p>${m('checkbox', { value: 'times', checked: true }, 'Show times')}</div>`;
export const SETTINGS_CODE = `<div><p>Density</p><m-radios value="default" aria-label="Density">${DENSITIES.map(name => `<m-radio value="${name.toLowerCase()}">${name}</m-radio>`).join('')}</m-radios><m-divider></m-divider><p>Inbox</p><m-checkbox value="times" checked="">Show times</m-checkbox></div>`;
export const settingsApp = (sheet: (content: string) => string) => app('mail property-app--beside', `<div class="property-stays"><p class="property-stays__count">${MAILS.length} messages</p>${m('list', { 'aria-label': 'Messages', variant: 'segmented', tone: 'surface-container', class: 'property-mail__list' }, MAILS.map(([from, about, initials, time]) => m('list-item', { headline: from, 'supporting-text': about, 'leading-avatar': initials, 'trailing-text': time })).join(''))}</div>`, false, sheet(settingsSheet), bar('Inbox', ['menu', 'Open navigation'], ['settings', 'Settings']));
