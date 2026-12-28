// The apps behind the toolbar in a device stage: a message read with its actions, and a note whose toolbar formats it.
// What a press does is in src/client/catalog/toolbar.ts.
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

export const INBOX = [
  ['Ali Connors', 'Brunch this weekend?', '10:12'], ['Trevor Hansen', 'The train tickets', '9:20'], ['Britta Holt', 'Birthday gift', '8:47'], ['Lee Chen', 'Recipe to try', 'Thu'],
  ['Jordan Price', 'Weekend hike', 'Thu'], ['Mia Torres', 'Holiday photos', 'Wed'], ['Priya Nair', 'Book club, chapter nine', 'Tue'], ['Omar Said', 'The spare keys', 'Mon'], ['Dana Kim', 'Concert on the 12th', 'Mon'],
  ['Rosa Lind', 'Plants while we’re away', 'Sun'], ['Tom Berg', 'Your bike is ready', 'Sat'], ['Ines Moreau', 'Notes from the choir', 'Fri'],
] as const;
export const inboxRow = ([from, subject, time]: readonly [string, string, string]) => m('list-item', { value: from, headline: from, 'supporting-text': subject, 'trailing-text': time, 'leading-avatar': from.charAt(0) });

const photo = (id: number, width: number, height: number, alt: string) => `<img src="https://picsum.photos/id/${id}/${width}/${height}" alt="${alt}" width="${width}" height="${height}">`;
const MESSAGES = [
  ['Ada Vale', '9:24', 'Saturday at the lake', ['The boat is ours from ten until four. I will bring the basil and the good bread, so you only need the towels.', 'Lee is driving and has two seats left. If you would rather take the train, the 8:52 gets in with time to spare.', 'Shall we meet at the pier?'], [[1011, 'A canoe on the lake'], [1015, 'The river below the lake']]],
  ['Trevor Hansen', '9:20', 'The train tickets', ['Booked: four seats together, by the window, with a table for the cards.', 'We leave at 8:52 from platform six. The tickets are in the shared folder, one for each of you.'], [[1016, 'The canyon the line crosses'], [1018, 'Mountains from the window']]],
  ['Britta Holt', '8:47', 'Birthday gift', ['I found the lamp Sam was looking at, in green. It is a little over what we said, so tell me before noon if that is too much.', 'I can pick it up on my way home and wrap it tonight.'], [[1060, 'The café beside the shop'], [1059, 'Inside the shop']]],
] as const;
/** Messages read one at a time. */
export const mailMessages = '<div aria-live="polite">'
  + MESSAGES.map(([from, time, subject, text, photos], index) => `<article class="property-mail__message" data-message${index ? ' hidden' : ''}><p class="property-mail__subject">${subject}</p>${m('list', { 'aria-label': 'From', selection: 'none' }, m('list-item', { headline: from, 'supporting-text': 'to me', 'trailing-text': time, 'leading-avatar': from.charAt(0) }))}${text.map(line => `<p>${line}</p>`).join('')}<div class="property-mail__photos">${photos.map(([id, alt]) => photo(id, 400, 300, alt)).join('')}</div></article>`).join('')
  + `<div class="property-mail__reply" data-reply hidden>${m('text-field', { variant: 'outlined', label: 'Your reply', type: 'multiline', rows: 3 })}</div></div>`;
/** A message with its toolbar: archived, deleted, snoozed or marked unread, it gives way to the next; Reply opens a reply. */
export const messageApp = (toolbar: string, docked: boolean) => `<div class="property-app property-app--scaffold property-mail${docked ? '' : ' property-mail--floating'}">${appScreen({ top: appBar('', ['arrowBack', 'Back to the inbox'], [['star', 'Star']]), bottom: docked ? toolbar : '', main: mailMessages })}${docked ? '' : toolbar}</div>`;

/** A note being written: its text can be edited, and its toolbar formats what is selected. The buttons are centred, as M3 has
 *  them from medium windows up (https://m3.material.io/components/toolbars/guidelines, read 2026-12-27); on a phone the same
 *  five, 32dp apart, take its width. */
export const noteApp = (toolbar: string) => `<div class="property-app property-app--scaffold property-note">${appScreen({ top: appBar('Notes', ['arrowBack', 'All notes']), bottom: toolbar, main: '<div class="property-note__text" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Note" spellcheck="false" data-note>'
  + '<p class="property-note__title">Packing for the coast</p><p>Walking shoes, a <b>warm layer</b> for the evenings, and the small tent.</p><p>Ask Sam about the stove, and whether the gas fits.</p><p>Swimsuit. <i>Two</i> towels this time.</p><p>Leave the keys with Rosa on Friday, before six.</p><p class="property-note__title">Food</p><p>Oats, coffee, the <b>good olive oil</b>, lemons, and two loaves from the corner.</p><p>Fish from the harbour on Saturday morning. <u>Go before nine</u>, it is gone by ten.</p><p>Something sweet for the drive.</p><p class="property-note__title">If it rains</p><p>The lighthouse is open until five, and the café below it has cards and a stove.</p>'
  + `<div class="property-note__photos" contenteditable="false">${photo(58, 400, 300, 'The lighthouse on its rocks')}${photo(638, 400, 300, 'The coast road above the beach')}</div>`
  + '<p class="property-note__title">Going home</p><p>Empty the bins, close the shutters, and leave the key in the blue pot.</p><p>The slow road back, along the cliffs. <i>There is time.</i></p></div>' })}</div>`;
