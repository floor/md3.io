// The app behind the dialog page's At a glance: photos picked in a library, which a dialog asks about before they go for
// good. It is for such a decision that M3 has a dialog, its title the question it asks; what can be undone is a snackbar's
// (https://m3.material.io/components/dialogs/guidelines, read 2026-12-27). What a press does is in
// src/client/catalog/dialog-app.ts.
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

const PICKED = [0, 3, 8];
const PHOTOS = [[429, 'Raspberries in a white bowl'], [312, 'Honey on a wooden dipper'], [835, 'Cakes with lemon and flowers'], [1080, 'Strawberries in rows'], [292, 'A red onion and pepper'], [999, 'A pie on a dark table'], [326, 'A bowl of broth held in one hand'], [674, 'Blue grapes in two hands'],
  [493, 'Strawberries and oats'], [1060, 'Coffee being made at the bar'], [488, 'A salad in a round pan'], [766, 'Roasted coffee beans'], [882, 'A coffee on a stool'], [627, 'Green beans'], [42, 'A cup on a café table'], [824, 'A pineapple in the grass']] as const;

/** The library, three of its photos picked, and the dialog over it. */
export const deleteApp = (dialog: string) => `<div class="property-app property-app--scaffold property-app--picks property-dialog-screen property-dialog-screen--scrim" data-delete-app>${appScreen({
  top: appBar(`${PICKED.length} selected`, ['close', 'Clear the selection', { 'data-clear': true }], [['delete', 'Delete', { 'data-asks': true, 'aria-haspopup': 'dialog' }]]),
  main: `<div class="property-picks" data-picks>${PHOTOS.map(([id, alt], at) => `<div class="property-picks__photo${PICKED.includes(at) ? ' is-picked' : ''}" data-pick><img src="https://picsum.photos/id/${id}/240/240" alt="${alt}" width="240" height="240">${m('checkbox', { 'aria-label': `Select: ${alt}`, checked: PICKED.includes(at) })}</div>`).join('')}</div><p class="property-app__none" data-none hidden>No photos left</p>`,
})}${dialog}</div>`;
