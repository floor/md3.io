// The apps behind the FAB, the extended FAB and the FAB menu in a device stage, each on material's scaffold with the button
// over it: an album, notes, a day of a trip, mail, files and a music library. The button does its work: it adds what the app's
// template holds (src/client/catalog/fab-app.ts), or opens a sheet (data/scenes).
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';
import { INBOX } from './message-screens';

type Icon = keyof typeof symbols;
interface FabScreen {
  title: string;
  leading: readonly [Icon, string];
  /** What is counted under the bar: one, several. */
  unit: readonly [string, string];
  count: number;
  /** The list or the grid, whose element has `data-fab-items`. */
  items: string;
  /** What the button adds, one after the other, or by the value chosen in its menu (`data-for`). */
  additions?: string;
}
const screen = ({ title, leading, unit, count, items, additions = '' }: FabScreen, button: string) =>
  `<div class="property-app property-app--scaffold property-app--fab" data-playground-set data-fab-app>${appScreen({ top: appBar(title, leading, [['search', 'Search']]),
    main: `<p class="property-app__count" role="status" data-fab-count data-one="${unit[0]}" data-many="${unit[1]}">${count} ${unit[1]}</p>${items}` })}${button}`
  + `${additions && `<template data-fab-additions>${additions}</template>`}</div>`;
const list = (label: string, rows: string, rest: Record<string, unknown> = {}) => m('list', { 'aria-label': label, selection: 'none', 'data-fab-items': true, ...rest }, rows);
const row = (headline: string, text: string, rest: Record<string, unknown> = {}) => m('list-item', { headline, 'supporting-text': text, ...rest });
const photo = ([id, alt]: readonly [number, string]) => `<img src="https://picsum.photos/id/${id}/240/240" alt="${alt}" width="240" height="240">`;
const PHOTOS = [[1036, 'Yellow tents in the snow'], [29, 'Snowy peaks under a blue sky'], [1018, 'A road through green hills'], [1015, 'A fjord between cliffs'], [1043, 'A cliff above a river and its pines'], [1051, 'A pier on a still lake'],
  [1016, 'Red rocks at sunset'], [1039, 'A waterfall in a green valley'], [1021, 'Trees in the mist'], [10, 'A forest by the sea']] as const;
const NEW_PHOTOS = [[177, 'A hiker above a misty valley'], [191, 'A road along a mountain'], [1040, 'A castle above a forest'], [1050, 'Rocks in a bay']] as const;
export const albumApp = (button: string) => screen({ title: 'Mountains', leading: ['arrowBack', 'All albums'], unit: ['photo', 'photos'], count: PHOTOS.length,
  items: `<div class="property-saved__grid" data-fab-items>${PHOTOS.map(photo).join('')}</div>`, additions: NEW_PHOTOS.map(photo).join('') }, button);

/** The sheet a button opens: its fields, and the two ways out. */
const writeSheet = (headline: string, fields: string, keep: readonly [string, Record<string, unknown>]) => m('bottom-sheet', { headline },
  `<div class="property-write">${fields}<div class="property-app__save">${m('button', { variant: 'text', 'data-cancel': true }, 'Cancel')}${m('button', { variant: 'filled', ...keep[1] }, keep[0])}</div></div>`);

const noteCard = (headline: string, text: string, photo = '') => m('card', { variant: 'outlined', clickable: true, headline, 'heading-level': 3 }, `${photo}<p>${text}</p>`);
const checkCard = (headline: string, lines: readonly (readonly [string, boolean])[]) => m('card', { variant: 'outlined', headline, 'heading-level': 3 }, `<div class="property-notes__checks">${lines.map(([label, checked]) => m('checkbox', { label, checked })).join('')}</div>`);
/** Two columns of notes, each as tall as its own; the pinned ones first. */
const noteColumns = (heading: string, columns: readonly (readonly string[])[], newest = false) => `<h2 class="property-notes__label">${heading}</h2><div class="property-notes__columns">${columns.map((cards, at) => `<div${newest && !at ? ' data-newest' : ''}>${cards.join('')}</div>`).join('')}</div>`;
/** The FAB opens a sheet for a new note; saved, it comes first under the pinned ones. */
export const notesApp = (button: string) => `<div class="property-app property-app--scaffold property-app--sheet property-app--fab" data-playground-set data-notes-app>${appScreen({ top: appBar('Notes', ['menu', 'Open navigation'], [['search', 'Search']]),
  main: `<div class="property-notes">${noteColumns('Pinned', [
    [noteCard('Lemon cake', 'Less sugar, ten minutes longer. Line the tin, and wait until it is cold before the icing.'), noteCard('Wi-Fi', 'The guest network. Its code is on the fridge, under the magnet.'), noteCard('Bike', 'New brake pads, and a bell for Sam. Pump the tires before Sunday.')],
    [noteCard('Books to read', 'The one Ada lent me, before May. Then the one about the lighthouse.'), noteCard('Gift ideas', 'Sam: the green lamp from the corner shop. Ada: two seats for the choir.')],
  ])}${noteColumns('Others', [
    [noteCard('Winter camp', 'Two tents, the small stove, dry socks for everyone. Omar brings the coffee.', '<img slot="media" src="https://picsum.photos/id/1036/372/248" alt="Tents beside a stone wall in a snowy valley" width="372" height="248">'), noteCard('Garden bench', 'Oak, 140 cm, under the pear tree.')],
    [checkCard('Shopping', [['Milk', true], ['Eggs', true], ['Sourdough', false], ['Lemons', false], ['Oat flakes', false]]), noteCard('Paint for the hall', 'Warm white, matt. Two liters cover it twice.')],
  ], true)}</div>` })}${button}`
  + `${writeSheet('New note', m('text-field', { variant: 'outlined', label: 'Title' }) + m('text-field', { variant: 'outlined', label: 'Note', type: 'multiline', rows: 2 }), ['Save', { 'data-save': true }])}</div>`;

const RECORDS = [['Acoustic Hours', 'June Harper', 145, 'The head of a guitar'], ['Back Alley', 'Marlow Grey', 1047, 'A narrow street between brick walls'], ['Blue Room', 'Aster', 1068, 'A vase on a blue table'], ['Concrete', 'The Needles', 1081, 'The corner of a tall white building'],
  ['Deep Water', 'Glass Souls', 1069, 'An orange jellyfish in blue water'], ['First Leaves', 'June Harper', 167, 'Yellow autumn leaves'], ['Half Past Seven', 'The Needles', 175, 'A clock\u2019s face'], ['Live at the Hall', 'Glass Souls', 158, 'A crowd under a stage\u2019s lights'],
  ['Mirror Lake', 'Ada Vale', 1011, 'A canoe on a blue lake'], ['Old Town', 'Marlow Grey', 188, 'Snow on the roofs of a town'], ['Red Rocks', 'Ada Vale', 1016, 'Red cliffs at sunset'], ['Towers', 'Aster', 1048, 'Skyscrapers seen from the street']] as const;
/** After M3's figure (https://m3.material.io/components/fab-menu/guidelines): the menu makes a playlist, a collection or a station. */
export const libraryApp = (button: string) => `<div class="property-app property-app--scaffold property-app--sheet property-app--fab" data-playground-set data-library-app>${appScreen({ top: appBar('Library', ['menu', 'Open navigation'], [['search', 'Search']]),
  main: `<div class="property-library" data-library>${RECORDS.map(([headline, subhead, id, alt]) => m('card', { variant: 'filled', headline, subhead, 'heading-level': 2 }, `<img slot="media" src="https://picsum.photos/id/${id}/372/372" alt="${alt}" width="372" height="372">`)).join('')}</div>` })}${button}`
  + `${writeSheet('New playlist', m('text-field', { variant: 'outlined', label: 'Name' }), ['Create', { 'data-create': true }])}</div>`;

const stop = ([headline, text, icon, time]: readonly [string, string, Icon, string]) => row(headline, text, { 'leading-icon': symbols[icon], 'trailing-text': time });
const STOPS = [['Morning swim', 'The beach below the hotel', 'landscape', '7:00'], ['Fish market', 'Breakfast at the counter', 'restaurant', '8:00'], ['Harbor walk', 'To the lighthouse and back', 'landscape', '10:30'], ['Old town', 'The clock tower, then the market hall', 'explore', '11:45'],
  ['Noodle bar', 'Two seats by the window', 'restaurant', '13:00'], ['Museum of design', 'Tickets are in the folder', 'explore', '14:00'], ['Coffee with Rosa', 'The café beside the museum', 'restaurant', '15:45'], ['Sunset point', 'Bus 12 goes up the hill', 'landscape', '17:40'], ['Dinner with Sam', 'A table for four', 'restaurant', '19:30'],
  ['Concert in the park', 'Bring a blanket', 'explore', '21:15']] as const;
const NEW_STOPS = [['Botanical garden', 'The glasshouse is open', 'landscape', '16:30'], ['Lunch on the pier', 'If the sun is out', 'restaurant', '12:30'], ['Night ferry', 'From the old dock', 'explore', '22:00'], ['Bookshop', 'On the way to dinner', 'explore', '18:30']] as const;
/** A stop added takes its place by its time. */
export const tripApp = (button: string) => screen({ title: 'Day 2', leading: ['arrowBack', 'The trip'], unit: ['stop', 'stops'], count: STOPS.length, items: list('Stops', STOPS.map(stop).join(''), { 'data-fab-sorted': true }), additions: NEW_STOPS.map(stop).join('') }, button);

/** What each message of the inbox says first. */
const FIRST = ['The place by the canal opens at ten, shall I book for four?', 'Booked: four seats together, by the window, with a table for the cards.', 'I found the lamp Sam was looking at, in green. Shall we take it?', 'Lemons, not limes, and twice the ginger it says.',
  'The upper trail is dry again. We could start early and be back for lunch.', 'All of them are in the shared album now, the boat ones too.', 'I was thinking that we would start with the last page and work back.', 'They are with the neighbours, who are in all week.',
  'Doors at seven. I made a reservation at the place across the street.', 'The ferns need water twice, the cactus not at all. The key is under the pot.', 'New brake pads, and we trued the front wheel. Open until six.', 'The second half was a little fast, the ending was lovely.'];
const CHATS = [['Lee Chen', 'On my way, five minutes', '12:20'], ['Book club', 'Priya: who has the last chapter?', '11:48'], ['Trevor Hansen', 'Platform six, near the front', '9:31'], ['Mia Torres', 'You: that one, yes', 'Thu'], ['Weekend hike', 'Jordan: boots, not trainers', 'Thu'], ['Rosa Lind', 'The ferns look happy', 'Wed'],
  ['Omar Said', 'You: thank you!', 'Tue'], ['Choir', 'Ines: bring the blue folder', 'Tue'], ['Dana Kim', 'Two tickets left', 'Mon'], ['Ali Connors', 'Same table as last time?', 'Mon'], ['Tom Berg', 'Ready after four', 'Sun'], ['Britta Holt', 'It fits in the box', 'Sat']] as const;
const CALLS = [['Design review', 'With Rosa and 5 others', '14:00'], ['Lee Chen', '12 minutes', '11:05'], ['Choir committee', '48 minutes', 'Thu'], ['Mia Torres', '26 minutes', 'Thu'], ['Garden plans', '31 minutes', 'Wed'], ['Ali Connors', 'Missed', 'Tue'], ['Book club', '1 hour, 10 minutes', 'Tue'],
  ['Omar Said', '4 minutes', 'Mon'], ['Weekend hike', '18 minutes', 'Sun'], ['Trevor Hansen', '9 minutes', 'Sat'], ['Dana Kim', '22 minutes', 'Sat'], ['Britta Holt', 'Missed', 'Fri']] as const;
const person = ([name, text, time]: readonly [string, string, string]) => row(name, text, { 'leading-avatar': name.charAt(0), 'trailing-text': time });
/** The main action of each destination, above the navigation bar (https://m3.material.io/components/extended-fab/guidelines); it opens the sheet. */
export const composeApp = (button: string) => {
  const place = (value: string, title: string, action: string, create: string, rows: string) => `<div data-place="${value}" data-title="${title}" data-action="${action}" data-new="${create}"${value === 'mail' ? '' : ' hidden'}>${m('list', { 'aria-label': title, selection: 'none' }, rows)}</div>`;
  return `<div class="property-app property-app--scaffold property-app--sheet property-app--fab property-app--mailbox" data-playground-set data-compose-app>${appScreen({ top: appBar('Inbox', ['menu', 'Open navigation'], [['search', 'Search']]),
    main: place('mail', 'Inbox', 'Compose', 'New message', INBOX.map(([from, subject, time], at) => person([from, `${subject}\n${FIRST[at]}`, time])).join('')) + place('chat', 'Chat', 'New chat', 'New chat', CHATS.map(person).join('')) + place('meet', 'Meet', 'New meeting', 'New meeting', CALLS.map(person).join('')),
    bottom: m('navigation-bar', { value: 'mail', 'aria-label': 'Main' }, ([['mail', 'Mail', 'mailFilled'], ['chat', 'Chat', 'chatBubble'], ['meet', 'Meet', 'videocam']] as const).map(([value, text, icon]) => m('navigation-bar-item', { value, icon: symbols[icon] }, text)).join('')) })}${button}`
    + m('bottom-sheet', { headline: 'New message' }, `<div class="property-write" data-state="write">${m('text-field', { variant: 'outlined', label: 'To' })}${m('text-field', { variant: 'outlined', label: 'Message' })}<div class="property-app__save">${m('button', { variant: 'text', 'data-discard': true }, 'Discard')}${m('button', { variant: 'filled', 'data-send': true }, 'Send')}</div></div>`
      + `<div class="property-write" data-state="sent" hidden><p role="status">Sent</p><div class="property-app__save">${m('button', { variant: 'text', 'data-undo': true }, 'Undo')}</div></div>`) + '</div>';
};

const file = (headline: string, text: string, icon: Icon, rest: Record<string, unknown> = {}) => row(headline, text, { 'leading-icon': symbols[icon], ...rest });
export const filesApp = (button: string) => screen({ title: 'Files', leading: ['menu', 'Open navigation'], unit: ['item', 'items'], count: 9,
  items: list('Files', file('Travel', '12 files', 'folder') + file('Receipts', '48 files', 'folder') + file('Plan for the garden', 'Edited yesterday', 'article') + file('Lake photos', '31 photos', 'photoLibrary') + file('Recipes', '9 files', 'folder')
    + file('Rental contract', 'Edited in May', 'article') + file('House', '23 files', 'folder') + file('Birthday photos', '64 photos', 'photoLibrary') + file('Packing list', 'Edited last week', 'article')),
  additions: file('New folder', 'Empty', 'folder', { 'data-for': 'folder' }) + file('Train tickets', 'Uploaded just now', 'article', { 'data-for': 'upload' }) + file('Scan', 'One page, just now', 'image', { 'data-for': 'scan' }) }, button);

