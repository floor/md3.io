// The apps behind the FAB, the extended FAB and the FAB menu in a device stage, each on material's scaffold with the button
// over it: an album, notes, a day of a trip, an inbox and files. The button does its work: it adds what the app's template
// holds, or opens the editor. What a press does is in src/client/catalog/fab-app.ts.
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';
import { INBOX, inboxRow } from './message-screens';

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
  editor?: string;
}
const screen = ({ title, leading, unit, count, items, additions = '', editor = '' }: FabScreen, button: string) =>
  `<div class="property-app property-app--scaffold property-app--fab" data-playground-set data-fab-app>${appScreen({ top: appBar(title, leading, [['search', 'Search']]),
    main: `<p class="property-app__count" role="status" data-fab-count data-one="${unit[0]}" data-many="${unit[1]}">${count} ${unit[1]}</p>${items}` })}${button}`
  + `${additions && `<template data-fab-additions>${additions}</template>`}${editor}</div>`;
const list = (label: string, rows: string, rest: Record<string, unknown> = {}) => m('list', { 'aria-label': label, selection: 'none', 'data-fab-items': true, ...rest }, rows);
const row = (headline: string, text: string, rest: Record<string, unknown> = {}) => m('list-item', { headline, 'supporting-text': text, ...rest });
/** What the button opens over the app: its fields, a close button and the action that keeps them. */
const editor = (title: string, keep: readonly [Icon, string], fields: string) => `<div class="property-saved property-app--scaffold" data-fab-editor hidden>${appScreen({
  top: appBar(title, ['close', 'Close', { 'data-fab-close': true }], [[keep[0], keep[1], { 'data-fab-keep': true }]]), main: `<div class="property-app__fields">${fields}</div>` })}</div>`;

const photo = ([id, alt]: readonly [number, string]) => `<img src="https://picsum.photos/id/${id}/240/240" alt="${alt}" width="240" height="240">`;
const PHOTOS = [[1036, 'Yellow tents in the snow'], [29, 'Snowy peaks under a blue sky'], [1018, 'A road through green hills'], [1015, 'A fjord between cliffs'], [1043, 'A cliff above a river and its pines'], [1051, 'A pier on a still lake'],
  [1016, 'Red rocks at sunset'], [1039, 'A waterfall in a green valley'], [1021, 'Trees in the mist'], [10, 'A forest by the sea']] as const;
const NEW_PHOTOS = [[177, 'A hiker above a misty valley'], [191, 'A road along a mountain'], [1040, 'A castle above a forest'], [1050, 'Rocks in a bay']] as const;
export const albumApp = (button: string) => screen({ title: 'Mountains', leading: ['arrowBack', 'All albums'], unit: ['photo', 'photos'], count: PHOTOS.length,
  items: `<div class="property-saved__grid" data-fab-items>${PHOTOS.map(photo).join('')}</div>`, additions: NEW_PHOTOS.map(photo).join('') }, button);

const NOTES = [['Shopping list', 'Milk, eggs, bread, two lemons'], ['Trip to the lake', 'Book the 8:52 train, four seats'], ['Garden bench', 'Oak, 140 cm, under the pear tree'], ['Books to read', 'The one Ada lent me, before May'], ['Weekend', 'Call Anna, water the plants'],
  ['Paint for the hall', 'Two liters, the warm white'], ['Lemon cake', 'Less sugar, ten minutes longer'], ['Bike', 'New brake pads, pump the tires'], ['Gift for Sam', 'The green lamp from the corner shop']] as const;
const notes = NOTES.map(([title, text]) => row(title, text, { value: title })).join('');
/** The FAB opens a new note, and a note pressed opens too; kept, it is in the list. */
export const notesApp = (button: string) => screen({ title: 'Notes', leading: ['menu', 'Open navigation'], unit: ['note', 'notes'], count: NOTES.length, items: list('Notes', notes, { selection: 'single' }),
  editor: editor('Note', ['check', 'Save'], m('text-field', { label: 'Title', 'data-fab-field': 'headline' }) + m('text-field', { label: 'Note', type: 'multiline', rows: 6, 'data-fab-field': 'supporting-text' })) }, button);

const stop = ([headline, text, icon, time]: readonly [string, string, Icon, string]) => row(headline, text, { 'leading-icon': symbols[icon], 'trailing-text': time });
const STOPS = [['Morning swim', 'The beach below the hotel', 'landscape', '7:00'], ['Fish market', 'Breakfast at the counter', 'restaurant', '8:00'], ['Harbor walk', 'To the lighthouse and back', 'landscape', '10:30'], ['Old town', 'The clock tower, then the market hall', 'explore', '11:45'],
  ['Noodle bar', 'Two seats by the window', 'restaurant', '13:00'], ['Museum of design', 'Tickets are in the folder', 'explore', '14:00'], ['Coffee with Rosa', 'The café beside the museum', 'restaurant', '15:45'], ['Sunset point', 'Bus 12 goes up the hill', 'landscape', '17:40'], ['Dinner with Sam', 'A table for four', 'restaurant', '19:30'],
  ['Concert in the park', 'Bring a blanket', 'explore', '21:15']] as const;
const NEW_STOPS = [['Botanical garden', 'The glasshouse is open', 'landscape', '16:30'], ['Lunch on the pier', 'If the sun is out', 'restaurant', '12:30'], ['Night ferry', 'From the old dock', 'explore', '22:00'], ['Bookshop', 'On the way to dinner', 'explore', '18:30']] as const;
/** A stop added takes its place by its time. */
export const tripApp = (button: string) => screen({ title: 'Day 2', leading: ['arrowBack', 'The trip'], unit: ['stop', 'stops'], count: STOPS.length, items: list('Stops', STOPS.map(stop).join(''), { 'data-fab-sorted': true }), additions: NEW_STOPS.map(stop).join('') }, button);

/** The button opens a message; it is a FAB while the inbox scrolls down, and has its label again on the way up. */
export const composeApp = (button: string) => screen({ title: 'Inbox', leading: ['menu', 'Open navigation'], unit: ['message', 'messages'], count: INBOX.length, items: list('Messages', INBOX.map(inboxRow).join('')),
  editor: editor('New message', ['send', 'Send'], m('text-field', { label: 'To', type: 'email' }) + m('text-field', { label: 'Subject' }) + m('text-field', { label: 'Message', type: 'multiline', rows: 6 })) }, button);

const file = (headline: string, text: string, icon: Icon, rest: Record<string, unknown> = {}) => row(headline, text, { 'leading-icon': symbols[icon], ...rest });
export const filesApp = (button: string) => screen({ title: 'Files', leading: ['menu', 'Open navigation'], unit: ['item', 'items'], count: 9,
  items: list('Files', file('Travel', '12 files', 'folder') + file('Receipts', '48 files', 'folder') + file('Plan for the garden', 'Edited yesterday', 'article') + file('Lake photos', '31 photos', 'photoLibrary') + file('Recipes', '9 files', 'folder')
    + file('Rental contract', 'Edited in May', 'article') + file('House', '23 files', 'folder') + file('Birthday photos', '64 photos', 'photoLibrary') + file('Packing list', 'Edited last week', 'article')),
  additions: file('New folder', 'Empty', 'folder', { 'data-for': 'folder' }) + file('Train tickets', 'Uploaded just now', 'article', { 'data-for': 'upload' }) + file('Scan', 'One page, just now', 'image', { 'data-for': 'scan' }) }, button);

export const notesMenuApp = (button: string) => screen({ title: 'Notes', leading: ['menu', 'Open navigation'], unit: ['note', 'notes'], count: NOTES.length, items: list('Notes', NOTES.map(([title, text]) => file(title, text, 'edit')).join('')),
  additions: file('New note', 'Just now', 'edit', { 'data-for': 'note' }) + file('New list', 'Nothing to do yet', 'check', { 'data-for': 'list' }) + file('New photo', 'Just now', 'image', { 'data-for': 'photo' }) }, button);
