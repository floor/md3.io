// The apps the snackbar page shows in a device stage: photos, an inbox, recipes, files on a tablet, a profile and maps to
// download. Each does what it says, then its snackbar tells it, and undoes it where it can. What a press does is in
// src/client/catalog/snackbar-app.ts. Where the snackbar stands follows https://m3.material.io/components/snackbar/guidelines
// (read 2026-12-26): in front of the content, above a FAB, a docked toolbar or a navigation bar, never over them.
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';
import { INBOX } from './message-screens';
import { RECIPES } from './search-screens';

type Icon = keyof typeof symbols;
/** The app, its snackbar over it: `over` is what stands under the snackbar, which it clears. */
const app = (name: string, over: 'toolbar' | 'fab' | 'bar' | 'rail' | 'none', screen: string, snackbar: string, rest = '') =>
  `<div class="property-app property-app--scaffold property-app--snack property-app--over-${over}" data-snack-app="${name}">${screen}${rest}${snackbar}</div>`;
/** A row's own button: the row it names, and what it does. */
const rowButton = (row: string, icon: Icon, label: string, does: string, rest: Record<string, string | number | boolean> = {}) => m('icon-button', { slot: 'trailing', icon: symbols[icon], 'aria-label': label, 'data-row': row, [`data-${does}`]: true, ...rest });
const rows = (label: string, items: string, rest: Record<string, string | number | boolean> = {}) => m('list', { 'aria-label': label, selection: 'none', ...rest }, items);
/** What a list says once it has no rows. */
const none = (text: string, rest = '') => `<p class="property-app__none" data-none${rest} hidden>${text}</p>`;

const PHOTOS = [[1011, 'A canoe on a mountain lake', 'Canoe'], [1015, 'A river between hills', 'River'], [1016, 'A canyon at dusk', 'Canyon'], [1018, 'Green mountains under clouds', 'Mountains'], [1036, 'Yellow tents in the snow', 'Snow camp'], [1043, 'A cliff above a river and its pines', 'Cliff']] as const;
const image = (id: number, width: number, height: number, alt: string) => `<img src="https://picsum.photos/id/${id}/${width}/${height}" alt="${alt}" width="${width}" height="${height}">`;
/** A photo open in a gallery, its actions in the toolbar. */
const photosApp = (snackbar: string, toolbar: string) => app('photos', 'toolbar', appScreen({
  top: appBar(PHOTOS[1][2]),
  main: `<div class="property-photo-view">${PHOTOS.map(([id, alt, title], index) => `<figure data-photo="${id}" data-title="${title}"${index === 1 ? '' : ' hidden'}>${image(id, 440, 900, alt)}</figure>`).join('')}${none('No photos left')}</div>`,
  bottom: toolbar,
}), snackbar);

const message = ([from, subject]: readonly [string, string, string]) => m('list-item', { value: from, headline: from, 'supporting-text': subject, 'leading-avatar': from.charAt(0) }, rowButton(from, 'archive', `Archive the message from ${from}`, 'archive'));
/** Messages archived from their row and brought back, and a message written from the FAB, which the snackbar stays above. */
const inboxApp = (snackbar: string) => app('inbox', 'fab', appScreen({ top: appBar('Inbox'), main: rows('Inbox', INBOX.map(message).join('')) + none('Nothing left to read') }), snackbar,
  `<template data-first>${message(['Sandra Adams', 'Summer barbecue', '9:41'])}</template>${m('fab', { icon: symbols.edit, 'aria-label': 'Compose', 'data-compose': true })}`
  + `<div class="property-app__write" data-editor role="group" aria-label="New message" hidden>${m('text-field', { label: 'To', type: 'email' }) + m('text-field', { label: 'Message' })}`
  + `<div class="property-app__save">${m('button', { variant: 'text', 'data-editor-close': true }, 'Discard') + m('button', { variant: 'filled', 'data-editor-send': true }, 'Send')}</div></div>`);

const tabs = (items: readonly (readonly [string, string, Icon, ...unknown[]])[], tag: 'navigation-bar' | 'navigation-rail', label: string, value = items[0]![0]) =>
  m(tag, { value, 'aria-label': label, 'data-tabs': true, ...(tag === 'navigation-rail' ? { 'no-toggle': true } : {}) }, items.map(([value, text, icon]) => m(`${tag}-item`, { value, icon: symbols[icon] }, text)).join(''));
const recipe = ([headline, text, time, id]: (typeof RECIPES)[number], kept: boolean) => m('list-item', { value: headline, headline, 'supporting-text': `${text} · ${time}`, 'leading-image': `https://picsum.photos/id/${id}/112/112` },
  rowButton(headline, 'heart', `Favorite: ${headline}`, 'keep', { toggle: true, 'selected-icon': symbols.heartFill, ...(kept ? { selected: true } : {}) }));
/** Recipes given a heart, and those under their own destination, which the snackbar's View opens. */
const recipesApp = (snackbar: string) => {
  // Enough to fill the screen, the newest last.
  const kept = [0, 2, 3, 4, 5, 6, 7, 8, 1];
  return app('recipes', 'bar', appScreen({ top: appBar('Recipes'),
    main: `<div data-tab="all" data-title="Recipes">${rows('Recipes', RECIPES.map((row, index) => recipe(row, kept.includes(index))).join(''))}</div><div data-tab="kept" data-title="Favorites" hidden>${rows('Favorites', kept.map(index => recipe(RECIPES[index]!, true)).join(''))}${none('Give a recipe a heart to find it here')}</div>`,
    bottom: tabs([['all', 'Recipes', 'restaurant'], ['kept', 'Favorites', 'heart']], 'navigation-bar', 'Recipe book') }), snackbar);
};

const FILES = [['Plan for the garden', 'Edited yesterday', 'article'], ['Rental contract', 'Edited in May', 'article'], ['Lake photos', '31 photos', 'photoLibrary'], ['Receipts', '48 files', 'folder'], ['Travel', '12 files', 'folder'], ['Packing list', 'Edited last week', 'article'], ['Birthday photos', '64 photos', 'photoLibrary'], ['Recipes', '9 files', 'folder'], ['House', '23 files', 'folder'], ['Lease for the boat', 'Edited in April', 'article'], ['Choir notes', '7 files', 'folder']] as const;
const file = ([headline, text, icon]: FileRow, bin: boolean) => m('list-item', { value: headline, headline, 'supporting-text': text, 'leading-icon': symbols[icon] },
  rowButton(headline, bin ? 'undo' : 'delete', `${bin ? 'Restore' : 'Delete'} ${headline}`, 'bin'));
type FileRow = readonly [string, string, Icon];
const PLACES: readonly (readonly [string, string, Icon, readonly FileRow[]])[] = [
  ['photos', 'Photos', 'photoLibrary', [['Snow camp', '18 photos', 'photoLibrary'], ['Canyon at dusk', '7 photos', 'photoLibrary'], ['Garden in June', '42 photos', 'photoLibrary'], ['Grandma at ninety', '56 photos', 'photoLibrary'], ['First swim', '9 photos', 'photoLibrary'], ['The old house', '27 photos', 'photoLibrary']]],
  ['starred', 'Starred', 'star', [['Budget', 'Edited today', 'article'], ['Spare key list', 'Edited in June', 'article'], ['Passport copies', '4 files', 'folder'], ['Reading list', 'Edited on Monday', 'article'], ['Insurance', '6 files', 'folder'], ['Bike manual', 'Added in March', 'article']]],
  ['shared', 'Shared', 'folderShared', [['Barbecue plan', 'From Sandra Adams', 'article'], ['Weekend hike', 'From Jordan Price', 'article'], ['Holiday photos', 'From Mia Torres', 'photoLibrary'], ['Book club', 'From Priya Nair', 'folder'], ['Concert tickets', 'From Dana Kim', 'article'], ['Choir recordings', 'From Ines Moreau', 'folder']]],
  ['downloads', 'Downloads', 'download', [['Train tickets', 'Yesterday', 'article'], ['Lake map', 'On Monday', 'image'], ['Boat manual', 'Last week', 'article'], ['Recipe cards', 'Last week', 'folder'], ['Museum guide', 'In June', 'article'], ['Song sheets', 'In May', 'folder']]],
  ['all', 'Files', 'folder', FILES],
  // The newest is last.
  ['bin', 'Bin', 'delete', [['Draft letter', 'Edited in January', 'article'], ['Broken scans', '3 files', 'folder'], ['Blurry photos', '12 photos', 'photoLibrary'], ['Old timetable', 'Edited last year', 'article'], ['Packing list, copy', 'Edited last week', 'article'], ['Old lease', 'Edited in March', 'article']]],
];
/** Files deleted to the bin and restored; on a wide screen the snackbar is at the start, beside the rail. */
const filesApp = (snackbar: string) => app('files', 'rail', appScreen({ top: appBar('Files'), leading: tabs(PLACES, 'navigation-rail', 'Files', 'all'),
  main: PLACES.map(([place, title, , files]) => `<div data-tab="${place}" data-title="${title}"${place === 'all' ? '' : ' hidden'}>${rows(title, files.map(row => file(row, place === 'bin')).join(''))}${none(place === 'bin' ? 'The bin is empty' : 'No files')}</div>`).join('') }), snackbar);

/** A form: Save says it too, as a snackbar that goes by itself is easily missed. */
const profileApp = (snackbar: string) => app('profile', 'none', appScreen({ top: appBar('Profile'), main: '<div class="property-app__fields">'
  + m('text-field', { label: 'Name', value: 'Ada Vale' }) + m('text-field', { label: 'Email', type: 'email', value: 'ada@example.com' }) + m('text-field', { label: 'Phone', type: 'tel', value: '555 0142' }) + m('text-field', { label: 'City', value: 'Annecy' }) + m('text-field', { label: 'About', type: 'multiline', rows: 10, value: 'Out on the lake whenever it is not raining.' })
  + `<div class="property-app__save">${m('button', { variant: 'filled', 'data-save': true }, 'Save')}</div></div>` }), snackbar);

const MAPS = [['Annecy', '64 MB'], ['Lisbon', '182 MB'], ['Rome', '210 MB'], ['Oslo', '96 MB'], ['Porto', '88 MB'], ['Ghent', '41 MB'], ['Vienna', '134 MB'], ['Bergen', '52 MB'], ['Turin', '118 MB']] as const;
/** Maps kept for later: several can come down at once, and each is told in its turn. */
const mapsApp = (snackbar: string) => app('maps', 'none', appScreen({ top: appBar('Offline maps'), main: rows('Maps', MAPS.map(([city, size]) => m('list-item', { value: city, headline: city, 'supporting-text': size, 'leading-icon': symbols.explore }, rowButton(city, 'download', `Download ${city}`, 'download'))).join(''))
  + `<div class="property-app__save property-app__save--list">${m('button', { variant: 'tonal', icon: symbols.download, 'data-download-all': true }, 'Download all')}</div>` }), snackbar);

/** The open photo's toolbar. */
export const PHOTO_TOOLBAR = { variant: 'docked', ariaLabel: 'Photo actions', items: [{ icon: 'heart', ariaLabel: 'Favorite', toggle: true, selectedIcon: 'heartFill' }, { icon: 'photoLibrary', ariaLabel: 'Add to Summer', toggle: true }, { icon: 'delete', ariaLabel: 'Delete' }] };
export const SNACKBAR_APPS = { photos: photosApp, inbox: inboxApp, recipes: recipesApp, files: filesApp, profile: profileApp, maps: mapsApp } satisfies Record<string, (snackbar: string, toolbar: string) => string>;
