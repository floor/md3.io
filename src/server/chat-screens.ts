// The messaging apps of the list and the badge pages in a device stage: a chat pressed opens over the app, where it is
// answered; read, its badge goes, and the bar's count with it (src/client/catalog/chat-app.ts).
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

const conversation = `<div class="property-saved property-app--scaffold" data-chat hidden>${appScreen({ top: appBar('', ['arrowBack', 'Back to the chats', { 'data-chat-back': true }], [['send', 'Send', { 'data-chat-send': true }]]),
  main: '<div class="property-chat" role="log" aria-label="Messages" data-chat-log></div>', bottom: `<div class="property-chat__answer">${m('text-field', { variant: 'outlined', label: 'Message', 'data-chat-answer': true })}</div>` })}</div>`;
const app = (screen: string, name = '') => `<div class="property-app property-app--scaffold${name}" data-playground-set data-chat-app data-places>${screen}${conversation}</div>`;

/** A list of chats, the page's own list. */
export const chatsApp = (list: string) => app(appScreen({ top: appBar('Messages', ['menu', 'Open navigation'], [['search', 'Search']]), main: list }));

/** Who, what they said, when, and how many are unread. */
export type Chat = readonly [string, string, string, number?];
/** `badge` is the page's own component, written with its code: one unread chat's. */
type Badge = (chat: Chat) => string;
const chatRow = (badge: Badge) => ([from, text, time, unread]: Chat) => m('list-item', { value: from, headline: from, 'supporting-text': text, 'leading-avatar': from.charAt(0), ...(unread ? { 'data-unread': unread } : { 'trailing-text': time }) },
  // Its time over its badge. The list takes this into its own root, which the site's styles do not reach.
  unread ? `<span slot="trailing" style="display:grid;justify-items:end;gap:4px;font-size:11px;line-height:16px;color:var(--mtrl-sys-color-on-surface-variant)">${time}${badge([from, text, time, unread]).replace('<m-badge', `<m-badge data-unread-of="${from}"`)}</span>` : '');
/** The places whose rows open a conversation; the others' are only read. */
const TALKS = ['chat', 'groups', 'mail', 'rooms', 'messages'];
/** An app's destinations, in a bar or a rail, whose badges are what is new in each but the one shown. */
export const badgedApp = (title: string, lists: Record<string, Chat[]>, destinations: string, badge: Badge) => app(appScreen({ top: appBar(title, undefined, [['search', 'Search'], ['moreVert', 'More options']]),
  main: Object.entries(lists).map(([place, rows], at) => m('list', { 'aria-label': place, 'data-for': place, selection: TALKS.includes(place) ? 'single' : 'none', ...(at ? { hidden: true } : {}) }, rows.map(chatRow(badge)).join(''))).join(''), [destinations.startsWith('<m-navigation-rail') ? 'leading' : 'bottom']: destinations }), ' property-app--places');
