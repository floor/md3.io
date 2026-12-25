// The apps behind the snackbar and the toolbar in a device stage: an inbox whose messages are archived and brought back,
// a photo saved to an album, a message read with its actions, and a note whose toolbar formats it. What a press does is in
// the browser's part of each (src/client/catalog/snackbar.ts, toolbar.ts).
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appScreen } from './app-screen';

type Icon = keyof typeof symbols;
const bar = (headline: string, leading: readonly [Icon, string], actions: readonly (readonly [Icon, string])[] = []) => m('app-bar', { slot: 'top', type: 'small', headline, 'no-scroll': true },
  m('icon-button', { slot: 'leading', icon: symbols[leading[0]], 'aria-label': leading[1] }) + actions.map(([icon, label]) => m('icon-button', { slot: 'trailing', icon: symbols[icon], 'aria-label': label })).join(''));

const INBOX = [
  ['Ali Connors', 'Brunch this weekend?', '10:12'], ['Trevor Hansen', 'The train tickets', '9:20'], ['Britta Holt', 'Birthday gift', '8:47'], ['Lee Chen', 'Recipe to try', 'Thu'],
  ['Jordan Price', 'Weekend hike', 'Thu'], ['Mia Torres', 'Holiday photos', 'Wed'], ['Priya Nair', 'Book club, chapter nine', 'Tue'], ['Omar Said', 'The spare keys', 'Mon'], ['Dana Kim', 'Concert on the 12th', 'Mon'],
  ['Rosa Lind', 'Plants while we’re away', 'Sun'], ['Tom Berg', 'Your bike is ready', 'Sat'], ['Ines Moreau', 'Notes from the choir', 'Fri'],
] as const;
const ARCHIVED = ['Sandra Adams', 'Summer barbecue', '9:41'] as const;
const inboxRow = ([from, subject, time]: readonly [string, string, string]) => m('list-item', { value: from, headline: from, 'supporting-text': subject, 'trailing-text': time, 'leading-avatar': from.charAt(0) });
/** A press archives a message, and the snackbar's Undo brings it back; one was archived just before the page opened. */
export const inboxApp = (snackbar: string) => `<div class="property-app property-app--scaffold property-app--snack">${appScreen({ top: bar('Inbox', ['menu', 'Open navigation'], [['search', 'Search']]),
  main: m('list', { 'aria-label': 'Inbox, press a message to archive it', selection: 'single' }, INBOX.map(inboxRow).join('')) })}<template data-archived>${inboxRow(ARCHIVED)}</template>${snackbar}</div>`;

const ALBUM = [[1080, 'Strawberries in a punnet'], [1011, 'A canoe on a mountain lake'], [1015, 'A river between hills'], [1016, 'A canyon at dusk'], [1018, 'Green mountains under clouds'], [1036, 'A snowy slope'], [1043, 'A cliff above a river and its pines'], [1059, 'A shop with framed pictures on its wall'], [1060, 'A barista at work']] as const;
const photo = (id: number, width: number, height: number, alt: string) => `<img src="https://picsum.photos/id/${id}/${width}/${height}" alt="${alt}" width="${width}" height="${height}">`;
/** A photo open in a gallery: its button saves it, and the snackbar's View opens the album it went to. */
export const savedPhotoApp = (snackbar: string) => `<div class="property-app property-app--scaffold property-app--snack">${appScreen({ main: `<div class="property-photo-page">${photo(1080, 440, 900, ALBUM[0][1])}`
  + `<div class="property-photo-page__bar">${m('icon-button', { icon: symbols.arrowBack, 'aria-label': 'Back' })}<span></span>${m('icon-button', { icon: symbols.photoLibrary, 'aria-label': 'Save to the album', 'data-save-photo': true })}</div></div>` })}${snackbar}`
  + `<div class="property-saved property-app--scaffold" data-album hidden>${appScreen({ top: bar('Summer', ['arrowBack', 'Back to the photo']), main: `<div class="property-saved__grid">${ALBUM.map(([id, alt]) => photo(id, 240, 240, alt)).join('')}</div>` })}</div></div>`;

const MESSAGES = [
  ['Ada Vale', '9:24', 'Saturday at the lake', ['The boat is ours from ten until four. I will bring the basil and the good bread, so you only need the towels.', 'Lee is driving and has two seats left. If you would rather take the train, the 8:52 gets in with time to spare.', 'Shall we meet at the pier?'], [[1011, 'A canoe on the lake'], [1015, 'The river below the lake']]],
  ['Trevor Hansen', '9:20', 'The train tickets', ['Booked: four seats together, by the window, with a table for the cards.', 'We leave at 8:52 from platform six. The tickets are in the shared folder, one for each of you.'], [[1016, 'The canyon the line crosses'], [1018, 'Mountains from the window']]],
  ['Britta Holt', '8:47', 'Birthday gift', ['I found the lamp Sam was looking at, in green. It is a little over what we said, so tell me before noon if that is too much.', 'I can pick it up on my way home and wrap it tonight.'], [[1060, 'The café beside the shop'], [1059, 'Inside the shop']]],
] as const;
/** A message with its toolbar: archived, deleted, snoozed or marked unread, it gives way to the next; Reply opens a reply. */
export const messageApp = (toolbar: string, docked: boolean) => `<div class="property-app property-app--scaffold property-mail${docked ? '' : ' property-mail--floating'}">${appScreen({ top: bar('', ['arrowBack', 'Back to the inbox'], [['star', 'Star']]), bottom: docked ? toolbar : '', main: '<div aria-live="polite">'
  + MESSAGES.map(([from, time, subject, text, photos], index) => `<article class="property-mail__message" data-message${index ? ' hidden' : ''}><p class="property-mail__subject">${subject}</p>${m('list', { 'aria-label': 'From', selection: 'none' }, m('list-item', { headline: from, 'supporting-text': 'to me', 'trailing-text': time, 'leading-avatar': from.charAt(0) }))}${text.map(line => `<p>${line}</p>`).join('')}<div class="property-mail__photos">${photos.map(([id, alt]) => photo(id, 400, 300, alt)).join('')}</div></article>`).join('')
  + `<div class="property-mail__reply" data-reply hidden>${m('text-field', { variant: 'outlined', label: 'Your reply', type: 'multiline', rows: 3 })}</div></div>` })}${docked ? '' : toolbar}</div>`;

/** A note being written: its text can be edited, and its toolbar formats what is selected. */
export const noteApp = (toolbar: string) => `<div class="property-app property-app--scaffold property-note">${appScreen({ top: bar('Notes', ['arrowBack', 'All notes']), bottom: toolbar, main: '<div class="property-note__text" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Note" spellcheck="false" data-note>'
  + '<p class="property-note__title">Packing for the coast</p><p>Walking shoes, a <b>warm layer</b> for the evenings, and the small tent.</p><p>Ask Sam about the stove, and whether the gas fits.</p><p>Swimsuit. <i>Two</i> towels this time.</p><p>Leave the keys with Rosa on Friday, before six.</p><p class="property-note__title">Food</p><p>Oats, coffee, the <b>good olive oil</b>, lemons, and two loaves from the corner.</p><p>Fish from the harbour on Saturday morning. <u>Go before nine</u>, it is gone by ten.</p><p>Something sweet for the drive.</p><p class="property-note__title">If it rains</p><p>The lighthouse is open until five, and the café below it has cards and a stove.</p><p class="property-note__title">Going home</p><p>Empty the bins, close the shutters, and leave the key in the blue pot.</p><p>The slow road back, along the cliffs. <i>There is time.</i></p></div>' })}</div>`;
