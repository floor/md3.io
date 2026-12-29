// The apps the menu page shows in a device stage: a photo to edit, songs to sort, something to send in a chat, and files
// with a menu each. The menu is the page's own component, in place over the app (src/client/catalog/menu-over.ts); what a
// choice does is in src/client/catalog/menu-app.ts. Where a menu opens follows
// https://m3.material.io/components/menus/guidelines (read 2026-12-26): below what opens it, or above it at the bottom of
// the screen.
import { clock, trackOf } from '../shared/albums';
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

type Icon = keyof typeof symbols;
const app = (name: string, screen: string, menu: string, rest = '') => `<div class="property-app property-app--scaffold property-app--menu" data-menu-app="${name}">${screen}${rest}${menu}</div>`;

const PHOTOS = [[1015, 'A fjord seen from its cliff', 'Fjord'], [1018, 'Green hills under low clouds', 'Hills'], [1043, 'A river under tall pines', 'River'], [1016, 'A red canyon at dusk', 'Canyon']] as const;
/** A photo open in a gallery: its menu turns it, takes its colour, brightens it, or deletes it. */
const photoApp = (menu: string) => app('photo', appScreen({
  top: appBar(PHOTOS[0][2], undefined, [['moreVert', 'Photo options', { 'data-opens': true }]]),
  main: `<div class="property-photo-view property-photo-view--edit">${PHOTOS.map(([id, alt, title], index) => `<figure data-title="${title}"${index ? ' hidden' : ''}><img src="https://picsum.photos/id/${id}/440/900" alt="${alt}" width="440" height="900"></figure>`).join('')}</div>`,
}), menu);

// Newest first: the order they were added in.
const SONGS = ([['Time in a Bottle', "You Don't Mess Around with Jim"], ['Light My Fire', 'Ananda Shankar'], ["She's a Rainbow", 'Their Satanic Majesties Request'], ['Sunday Morning', 'The Velvet Underground & Nico'], ['Wangaratta Wahine', 'Wangaratta Wahine'], ['Baron Samedi', 'Sheet Music'], ['Check My Machine', 'McCartney II'], ['The Magnificent Seven', 'Sandinista!'], ['Do You Feel It?', 'Scraps'], ['Rainbow Chaser', 'Songs of Love and Praise']] as const).map(([song, album]) => trackOf(song, album));
/** A playlist, in the order its menu gives it. */
const songsApp = (menu: string) => app('songs', appScreen({ top: appBar('Road trip', undefined, [['filterList', 'Sort', { 'data-opens': true }]]),
  main: m('list', { 'aria-label': 'Songs', selection: 'none' }, SONGS.map(({ title, artist, length, small }) => m('list-item', { value: title, headline: title, 'supporting-text': artist, 'trailing-text': clock(length), 'leading-image': small })).join('')) }), menu);

/** A chat: the menu of its add button opens upwards, and sends what is chosen. */
const chatApp = (menu: string) => app('chat', appScreen({ top: appBar('Ada Vale'),
  main: `<div class="property-chat" role="log" aria-label="Messages" data-log>${['We are at the pier already!', 'Where did you park?'].map(text => `<p class="property-chat__line">${text}</p>`).join('')}<p class="property-chat__line property-chat__line--mine">Two minutes away</p><p class="property-chat__line">Send me where you are, I will come and meet you</p></div>`,
  bottom: `<div class="property-chat__answer property-chat__answer--add">${m('icon-button', { icon: symbols.add, variant: 'tonal', 'aria-label': 'Add to the message', 'data-opens': true })}${m('text-field', { variant: 'outlined', label: 'Message', 'data-answer': true })}${m('icon-button', { icon: symbols.send, 'aria-label': 'Send', 'data-send': true })}</div>` }), menu,
`<template data-sends="photo"><img src="https://picsum.photos/id/1051/440/280" alt="A wooden jetty on a misty lake" width="220" height="140"></template>`
  + ([['place', 'explore', 'The old pier, gate 2'], ['file', 'article', 'Boat tickets']] as const).map(([value, icon, text]) => `<template data-sends="${value}"><span class="property-chat__sent"><span class="property-symbol">${symbols[icon]}</span>${text}</span></template>`).join(''));

const FILES: readonly (readonly [string, string, Icon])[] = [['Plan for the garden', 'Edited yesterday', 'article'], ['Lake photos', '31 photos', 'photoLibrary'], ['Rental contract', 'Edited in May', 'article'], ['Receipts', '48 files', 'folder'],
  ['Packing list', 'Edited last week', 'article'], ['Travel', '12 files', 'folder'], ['Birthday photos', '64 photos', 'photoLibrary'], ['Reading list', 'Edited on Monday', 'article'], ['Bike manual', 'Added in March', 'article'], ['Insurance', '6 files', 'folder']];
const file = ([name, text, icon]: (typeof FILES)[number]) => m('list-item', { value: name, headline: name, 'supporting-text': text, 'leading-icon': symbols[icon] },
  m('icon-button', { slot: 'trailing', icon: symbols.moreVert, 'aria-label': `Options for ${name}`, 'data-row': name, 'data-opens': true }));
/** Files, one menu for all the rows: it opens at the row whose button is pressed. */
const filesApp = (menu: string) => app('files', appScreen({ top: appBar('Files'),
  main: `${m('list', { 'aria-label': 'Files', selection: 'none' }, FILES.map(file).join(''))}<p class="property-app__none" data-none hidden>No files left</p>` }), menu,
`<template data-row-of>${file(['', '', 'article'])}</template>`);

export const MENU_APPS = { photo: photoApp, songs: songsApp, chat: chatApp, files: filesApp } satisfies Record<string, (menu: string) => string>;
