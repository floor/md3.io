// The apps behind the sheets in a device stage: a map with a restaurant's bottom sheet, a photo with its actions, and a
// stays search with its filters in a side sheet. Each sheet's content is here twice, as the figure draws it and as its
// code writes it, so the code stays what the figure shows (the owner, 2026-11-28).
import { symbols } from '../shared/icons';
import { STAY_FILTERS, STAYS, STAYS_CHOSEN, staysCount, stayShown } from '../shared/stays';

type Attributes = Record<string, string | number | boolean | undefined>;
const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const m = (name: string, attrs: Attributes = {}, content = '') => `<m-${name}${Object.entries(attrs)
  .map(([key, value]) => value === true ? ` ${key}` : value === false || value === undefined ? '' : ` ${key}="${escape(String(value))}"`).join('')}>${content}</m-${name}>`;
const photo = (id: number, width: number, height: number, alt = '') => `<img src="https://picsum.photos/id/${id}/${width}/${height}" alt="${escape(alt)}" width="${width}" height="${height}">`;
/** The app and its sheet in the stage's window, which holds the sheet: material fixes it to the nearest transformed box. */
const app = (name: string, page: string, modal: boolean, sheet: string) =>
  `<div class="property-app property-app--sheet property-app--${name}">${page}${modal ? '<div class="property-sheet-scrim" data-playground-scrim aria-hidden="true"></div>' : ''}${sheet}</div>`;

// A town's map, in the theme's colors: its blocks and streets, a park, a river, and the places found.
const pin = (x: number, y: number, chosen = false) => `<g class="property-town__pin${chosen ? ' property-town__pin--chosen' : ''}" transform="translate(${x} ${y})${chosen ? ' scale(1.5)' : ''}"><path d="M0 0C-5-8-13-13-13-23a13 13 0 0 1 26 0C13-13 5-8 0 0Z"/><circle cy="-23" r="5"/></g>`;
const townMap = '<svg class="property-town" viewBox="0 0 800 900" preserveAspectRatio="xMidYMin slice" aria-hidden="true">'
  + '<path class="property-town__park" d="M470 60h220v150H500zM90 500h170v140H60z"/>'
  + '<path class="property-town__water" d="M-20 330C120 300 200 400 330 390S560 270 820 330v90C600 370 520 470 350 480S120 400-20 425Z"/>'
  + '<g class="property-town__street"><path d="M-20 110 820 40M-20 250 820 225M-20 560 820 520M-20 700 820 690M130-20 90 920M300-20 290 920M450-20 480 920M650-20 690 920"/></g>'
  + '<g class="property-town__street property-town__street--wide"><path d="M-20 185C200 170 420 190 820 120M375-20C360 300 400 520 390 920"/></g>'
  + `${pin(262, 470)}${pin(530, 610)}${pin(512, 330)}${pin(285, 625)}${pin(500, 215)}${pin(385, 545, true)}</svg>`;
const mapPage = `<div class="property-map-page">${townMap}<div class="property-map-page__chips">${m('chips', { 'aria-label': 'Places' },
  ([['restaurant', 'Restaurants'], ['schedule', 'Open now'], ['star', 'Top rated']] as const).map(([icon, label], index) => m('chip', { variant: 'filter', selected: index === 0, icon: symbols[icon] }, label)).join(''))}</div></div>`;
const PLACE = {
  rating: '4.7 · 318 reviews · Italian · €€', hours: 'Open until 23:00 · 6 min walk',
  actions: [['filled', 'schedule', 'Book'], ['tonal', 'nearMe', 'Directions'], ['tonal', 'share', 'Share']],
  about: 'Hand-made pasta, a terrace over the river, and a wine list from small Italian growers.',
  details: [['Via del Porto 14', 'On the river, by the old bridge', 'explore'], ['Lunch 12:00 to 15:00', 'Dinner 19:00 to 23:00, closed on Mondays', 'schedule'], ['ristorantelumen.example', 'Menu and wine list', 'language']],
} as const;
const placeSheet = `<p class="property-sheet__text property-place__rating">${symbols.star}<span>${PLACE.rating}</span></p><p class="property-sheet__text">${PLACE.hours}</p>`
  + `<div class="property-map__actions">${PLACE.actions.map(([variant, icon, label]) => m('button', { variant, icon: symbols[icon] }, label)).join('')}</div>`
  + `${m('carousel', { class: 'property-place__photos', 'item-width': 160, padding: 24, 'corner-radius': 16, 'aria-label': 'Photos of the restaurant' },
    ([[42, 'A long wooden table by the window'], [882, 'Coffee on the terrace'], [674, 'Grapes from the grower'], [766, 'The coffee beans']] as const).map(([id, alt]) => m('carousel-item', { src: `https://picsum.photos/id/${id}/320/240`, alt })).join(''))}`
  + `<p class="property-sheet__text">${PLACE.about}</p>`
  + m('list', { 'aria-label': 'Details', selection: 'none', class: 'property-sheet-list property-place__details' }, PLACE.details.map(([headline, supporting, icon]) => m('list-item', { headline, 'supporting-text': supporting, 'leading-icon': symbols[icon] })).join(''));
export const PLACE_CODE = `<div><p>${PLACE.rating}</p><p>${PLACE.hours}</p><div>${PLACE.actions.map(([variant, , label]) => `<m-button variant="${variant}">${label}</m-button>`).join('')}</div>`
  + `<p>${PLACE.about}</p><m-list>${PLACE.details.map(([headline, supporting]) => `<m-list-item headline="${headline}" supporting-text="${supporting}"></m-list-item>`).join('')}</m-list></div>`;
export const mapApp = (modal: boolean, sheet: (content: string) => string) => app('map', mapPage, modal, sheet(placeSheet));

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
    + m('divider', { class: 'property-sheet-divider' }) + actionList('Song actions', SONG_ACTIONS)));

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
const staysPage = (places: string) => `<div class="property-stays"><header class="property-stays__top"><div><p class="property-stays__title">Stays</p><p data-stays-count role="status">${staysCount(STAYS.filter(stay => stayShown(stay, STAYS_CHOSEN)).length)}</p></div>${m('button', { variant: 'tonal', icon: symbols.filterList, 'data-catalog-open': 'side-sheet' }, 'Filters')}</header>${places}</div>`;
// Over the page, a button says what the choice leaves, and closes the sheet to show it.
const shownFirst = STAYS.filter(stay => stayShown(stay, STAYS_CHOSEN)).length;
const staysFilters = (modal: boolean) => `<div class="property-stays__filters" data-stays-filters>${STAY_FILTERS.map(({ title, options }) => `<div role="group" aria-label="${title}"><p class="property-sheet-label">${title}</p>${options.map(option => m('checkbox', { value: option, checked: STAYS_CHOSEN.includes(option) }, option)).join('')}</div>`).join(m('divider'))}`
  + `<div class="property-stays__actions">${modal ? m('button', { variant: 'filled', 'data-stays-show': true }, `Show ${shownFirst} places`) : ''}${m('button', { variant: 'text', 'data-stays-clear': true }, 'Clear all')}</div></div>`;
export const staysCode = (modal: boolean) => `<div>${STAY_FILTERS.map(({ title, options }) => `<p>${title}</p>${options.map(option => `<m-checkbox value="${option}"${STAYS_CHOSEN.includes(option) ? ' checked=""' : ''}>${option}</m-checkbox>`).join('')}`).join('<m-divider></m-divider>')}${modal ? `<m-button variant="filled">Show ${shownFirst} places</m-button>` : ''}<m-button variant="text">Clear all</m-button></div>`;
export const staysApp = (modal: boolean, list: boolean, sheet: (content: string) => string) => app(`stays ${modal ? 'property-app--modal' : 'property-app--beside'}`, staysPage(list ? stayList : stayCards), modal, sheet(staysFilters(modal)));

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
export const settingsApp = (sheet: (content: string) => string) => app('mail property-app--beside', `<div class="property-stays"><header class="property-stays__top"><div><p class="property-stays__title">Inbox</p><p>${MAILS.length} messages</p></div>${m('button', { variant: 'tonal', icon: symbols.settings, 'data-catalog-open': 'side-sheet' }, 'Settings')}</header>${m('list', { 'aria-label': 'Messages', variant: 'segmented', tone: 'surface-container', class: 'property-mail__list' }, MAILS.map(([from, about, initials, time]) => m('list-item', { headline: from, 'supporting-text': about, 'leading-avatar': initials, 'trailing-text': time })).join(''))}</div>`, false, sheet(settingsSheet));
