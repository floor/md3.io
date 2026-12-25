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
/** A photo open in a gallery, its actions in the toolbar; all the photos open over it. */
const photosApp = (snackbar: string, toolbar: string) => app('photos', 'toolbar', appScreen({
  top: appBar(PHOTOS[1][2], ['arrowBack', 'All photos', { 'data-photos-all': true }]),
  main: `<div class="property-photo-view">${PHOTOS.map(([id, alt, title], index) => `<figure data-photo="${id}" data-title="${title}"${index === 1 ? '' : ' hidden'}>${image(id, 440, 900, alt)}</figure>`).join('')}${none('No photos left')}</div>`,
  bottom: toolbar,
}), snackbar, `<div class="property-saved property-app--scaffold" data-photos-grid hidden>${appScreen({ top: appBar('Photos', ['arrowBack', 'Back to the photo', { 'data-photos-back': true }]),
  main: `<div class="property-saved__grid">${PHOTOS.map(([id, alt]) => `<button type="button" data-open-photo="${id}" aria-label="${alt}">${image(id, 240, 240, '')}</button>`).join('')}</div>` })}</div>`);

const message = ([from, subject]: readonly [string, string, string]) => m('list-item', { value: from, headline: from, 'supporting-text': subject, 'leading-avatar': from.charAt(0) }, rowButton(from, 'archive', `Archive the message from ${from}`, 'archive'));
/** Messages archived from their row and brought back, and a message written from the FAB, which the snackbar stays above. */
const inboxApp = (snackbar: string) => app('inbox', 'fab', appScreen({ top: appBar('Inbox'), main: rows('Inbox', INBOX.map(message).join('')) + none('Nothing left to read') }), snackbar,
  `<template data-first>${message(['Sandra Adams', 'Summer barbecue', '9:41'])}</template>${m('fab', { icon: symbols.edit, 'aria-label': 'Compose', 'data-compose': true })}`
  + `<div class="property-saved property-app--scaffold" data-editor hidden>${appScreen({ top: appBar('New message', ['close', 'Close', { 'data-editor-close': true }], [['send', 'Send', { 'data-editor-send': true }]]),
    main: `<div class="property-app__fields">${m('text-field', { label: 'To', type: 'email' }) + m('text-field', { label: 'Subject' }) + m('text-field', { label: 'Message', type: 'multiline', rows: 6 })}</div>` })}</div>`);

const tabs = (items: readonly (readonly [string, string, Icon])[], tag: 'navigation-bar' | 'navigation-rail', label: string) =>
  m(tag, { value: items[0]![0], 'aria-label': label, 'data-tabs': true, ...(tag === 'navigation-rail' ? { 'no-toggle': true } : {}) }, items.map(([value, text, icon]) => m(`${tag}-item`, { value, icon: symbols[icon] }, text)).join(''));
const recipe = ([headline, text, time, id]: (typeof RECIPES)[number], kept: boolean) => m('list-item', { value: headline, headline, 'supporting-text': `${text} · ${time}`, 'leading-image': `https://picsum.photos/id/${id}/112/112` },
  rowButton(headline, 'heart', `Favorite: ${headline}`, 'keep', { toggle: true, 'selected-icon': symbols.heartFill, ...(kept ? { selected: true } : {}) }));
/** Recipes given a heart, and those under their own destination, which the snackbar's View opens. */
const recipesApp = (snackbar: string) => {
  const kept = [1, 4];
  return app('recipes', 'bar', appScreen({ top: appBar('Recipes'),
    main: `<div data-tab="all" data-title="Recipes">${rows('Recipes', RECIPES.map((row, index) => recipe(row, kept.includes(index))).join(''))}</div><div data-tab="kept" data-title="Favorites" hidden>${rows('Favorites', kept.map(index => recipe(RECIPES[index]!, true)).join(''))}${none('Give a recipe a heart to find it here')}</div>`,
    bottom: tabs([['all', 'Recipes', 'restaurant'], ['kept', 'Favorites', 'heart']], 'navigation-bar', 'Recipe book') }), snackbar);
};

const FILES = [['Plan for the garden', 'Edited yesterday', 'article'], ['Rental contract', 'Edited in May', 'article'], ['Lake photos', '31 photos', 'photoLibrary'], ['Receipts', '48 files', 'folder'], ['Travel', '12 files', 'folder'], ['Packing list', 'Edited last week', 'article'], ['Birthday photos', '64 photos', 'photoLibrary'], ['Recipes', '9 files', 'folder'], ['House', '23 files', 'folder'], ['Lease for the boat', 'Edited in April', 'article'], ['Choir notes', '7 files', 'folder']] as const;
const file = ([headline, text, icon]: readonly [string, string, Icon], bin: boolean) => m('list-item', { value: headline, headline, 'supporting-text': text, 'leading-icon': symbols[icon] },
  rowButton(headline, bin ? 'undo' : 'delete', `${bin ? 'Restore' : 'Delete'} ${headline}`, 'bin'));
/** Files deleted to the bin and restored; on a wide screen the snackbar is at the start, beside the rail. */
const filesApp = (snackbar: string) => app('files', 'rail', appScreen({ top: appBar('Files'), leading: tabs([['all', 'Files', 'folder'], ['bin', 'Bin', 'delete']], 'navigation-rail', 'Files'),
  main: `<div data-tab="all" data-title="Files">${rows('Files', FILES.map(row => file(row, false)).join(''))}${none('No files')}</div><div data-tab="bin" data-title="Bin" hidden>${rows('Bin', file(['Old lease', 'Edited in March', 'article'], true))}${none('The bin is empty')}</div>` }), snackbar);

/** A form: Save says it too, as a snackbar that goes by itself is easily missed. */
const profileApp = (snackbar: string) => app('profile', 'none', appScreen({ top: appBar('Profile'), main: '<div class="property-app__fields">'
  + m('text-field', { label: 'Name', value: 'Ada Vale' }) + m('text-field', { label: 'City', value: 'Annecy' }) + m('text-field', { label: 'About', type: 'multiline', rows: 3, value: 'Out on the lake whenever it is not raining.' })
  + `<div class="property-app__save">${m('button', { variant: 'filled', 'data-save': true }, 'Save')}</div></div>` }), snackbar);

const MAPS = [['Annecy', '64 MB'], ['Lisbon', '182 MB'], ['Rome', '210 MB'], ['Oslo', '96 MB'], ['Porto', '88 MB'], ['Ghent', '41 MB']] as const;
/** Maps kept for later: several can come down at once, and each is told in its turn. */
const mapsApp = (snackbar: string) => app('maps', 'none', appScreen({ top: appBar('Offline maps'), main: `<div class="property-app__save property-app__save--top">${m('button', { variant: 'tonal', icon: symbols.download, 'data-download-all': true }, 'Download all')}</div>`
  + rows('Maps', MAPS.map(([city, size]) => m('list-item', { value: city, headline: city, 'supporting-text': size, 'leading-icon': symbols.explore }, rowButton(city, 'download', `Download ${city}`, 'download'))).join('')) }), snackbar);

/** The open photo's toolbar. */
export const PHOTO_TOOLBAR = { variant: 'docked', ariaLabel: 'Photo actions', items: [{ icon: 'heart', ariaLabel: 'Favorite', toggle: true, selectedIcon: 'heartFill' }, { icon: 'photoLibrary', ariaLabel: 'Add to Summer', toggle: true }, { icon: 'delete', ariaLabel: 'Delete' }] };
export const SNACKBAR_APPS = { photos: photosApp, inbox: inboxApp, recipes: recipesApp, files: filesApp, profile: profileApp, maps: mapsApp } satisfies Record<string, (snackbar: string, toolbar: string) => string>;
