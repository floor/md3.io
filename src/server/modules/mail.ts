// Mail, from assets/playground/mail.json: its list, a message, and the app the two make. A page takes what its component
// needs: a module alone, or the app with the navigation it asks for. What a press does is data/scenes/open-message.js.
import { symbols } from '../../shared/icons';
import { escape, m } from '../../shared/markup';
import { MAIL, type Message, type Rows } from '../from-data';
import { navigationOf, windowApp, type AppNavigation, type AppSettings } from './window';

/** The messages, one chosen at a time; `chosen` is the one open beside them. */
export const mailList = (rows: Rows, chosen?: string) => m('list', { 'aria-label': 'Inbox', selection: 'single', value: chosen },
  rows(MAIL, field => m('list-item', { value: field('id'), headline: field('from'), 'supporting-text': field('subject'), 'trailing-text': field('time'), 'leading-avatar': field('from[0]') })));

/**
 * One message, with what is done to it; `beside`, its list is beside it, and Back is hidden. Its texts are paragraphs:
 * titles of the app, not of the page around it. In the code they are empty, and the script writes them. Back points to
 * the list, on the start side: its arrow is mirrored in right to left (icon-directional).
 */
export const mailMessage = (message?: Message, beside = false) => {
  const { from = '', subject = '', time = '', body = [] } = message ?? {};
  return `<article class="scaffold-mail"><div class="scaffold-mail__bar">${m('icon-button', { icon: symbols.arrowBack, 'icon-directional': true, 'aria-label': 'Back to the inbox', 'data-scaffold-back': true, hidden: beside })}<span></span>`
    + `${m('icon-button', { icon: symbols.archive, 'aria-label': 'Archive' })}${m('icon-button', { icon: symbols.delete, 'aria-label': 'Delete' })}${m('icon-button', { icon: symbols.moreVert, 'aria-label': 'More' })}</div>`
    + `<p class="scaffold-title" data-mail-subject>${escape(subject)}</p><div class="scaffold-mail__from"><span class="scaffold-avatar" aria-hidden="true" data-mail-initial>${from.charAt(0)}</span><p><strong data-mail-from>${escape(from)}</strong><span data-mail-time>${time && `to me · ${escape(time)}`}</span></p></div>`
    + `<div data-mail-body>${body.map(line => `<p>${escape(line)}</p>`).join('')}</div>`
    + `<div class="scaffold-mail__actions">${m('button', { variant: 'tonal', icon: symbols.reply }, 'Reply')}${m('button', { variant: 'outlined', icon: symbols.share }, 'Forward')}</div></article>`;
};

const NAVIGATION: AppNavigation = { destinations: [['inbox', 'Mail', 'inbox'], ['chat', 'Chat', 'chatBubble'], ['meet', 'Meet', 'videocam']], action: ['Compose', 'edit'] };
/** The mail app: the list, and the message chosen beside it or in its place. */
export const mailApp = ({ navigation = 'auto', open = false, width }: AppSettings) => windowApp('data-inbox-app',
  { layout: 'list-detail', ...(navigation === 'auto' ? { navigation } : {}), 'list-label': 'Inbox', 'detail-label': 'Message' },
  (rows, inCode) => m('app-bar', { slot: 'top', headline: 'Inbox', 'no-scroll': true }, m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search' }))
    + navigationOf(navigation, NAVIGATION, inCode ? undefined : width)
    + `<div slot="list" class="scaffold-pane scaffold-inbox">${mailList(rows, open && !inCode ? MAIL.entries[0]!.id : undefined)}</div>`
    + `<div slot="detail" class="scaffold-pane scaffold-detail">${inCode ? mailMessage() : mailMessage(MAIL.entries[0], open)}</div>`);
