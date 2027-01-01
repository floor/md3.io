// Chat, from assets/playground/chat.json: its people, a conversation and what answers it, and the app they make. A page takes
// what its component needs: a module alone, or the app. What a press does, and what they answer, is data/scenes/talk.js.
import { symbols } from '../../shared/icons';
import { escape, m } from '../../shared/markup';
import { CHAT, type Conversation, type Line, type Rows } from '../from-data';
import { navigationOf, windowApp, type AppNavigation, type AppSettings } from './window';

/** The people, with the last thing said; `chosen` is the one whose conversation is beside them. */
export const chatList = (rows: Rows, chosen?: string) => m('list', { 'aria-label': 'Chats', selection: 'single', value: chosen },
  rows(CHAT, field => m('list-item', { value: field('id'), headline: field('name'), 'supporting-text': field('lines.at(-1).text'), 'trailing-text': field('time'), 'leading-avatar': field('name[0]') })));

const lineOf = ({ text, image, mine }: Line) => `<p class="scaffold-talk__line${mine ? ' scaffold-talk__line--mine' : ''}">${image ? `<img src="${image}" alt="${escape(text)}" width="220" height="140">` : escape(text)}</p>`;
/** What was said, the last line at the bottom; in the code the script writes it. */
export const chatLog = (person?: Conversation) => `<div class="scaffold-talk" role="log" aria-label="Messages" data-talk-log>${(person?.lines ?? []).map(lineOf).join('')}</div>`;
/** The answer: a field, its button, and a menu of what else can be sent. */
export const chatAnswer = () => m('icon-button', { icon: symbols.add, variant: 'tonal', 'aria-label': 'Add to the message', id: 'talk-add' })
  + m('text-field', { variant: 'outlined', label: 'Message', 'data-talk-answer': true })
  + m('icon-button', { icon: symbols.send, variant: 'filled', 'aria-label': 'Send', 'data-talk-send': true })
  + m('menu', { anchor: 'talk-add', position: 'top-start' }, ([['photo', 'image', 'Photo'], ['place', 'nearMe', 'Location'], ['file', 'article', 'File']] as const).map(([value, icon, text]) => m('menu-item', { value, icon: symbols[icon] }, text)).join(''));

const NAVIGATION: AppNavigation = { destinations: [['chats', 'Chats', 'chatBubble'], ['calls', 'Calls', 'call'], ['people', 'People', 'groups']], action: ['New chat', 'edit'] };
/** The chat app: its people, and the conversation chosen beside them or in their place, each pane under a bar of its own. */
export const chatApp = ({ navigation = 'auto', open = false, width }: AppSettings) => windowApp('data-talk-app',
  { layout: 'list-detail', ...(navigation === 'auto' ? { navigation } : {}), 'pane-bars': 'list-top detail-top detail-bottom', 'list-label': 'Chats', 'detail-label': 'Conversation' },
  (rows, inCode) => navigationOf(navigation, NAVIGATION, inCode ? undefined : width)
    + m('app-bar', { slot: 'list-top', headline: 'Chats', 'no-scroll': true }, m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search' }))
    + `<div slot="list" class="scaffold-pane scaffold-people">${chatList(rows, open && !inCode ? CHAT.entries[0]!.id : undefined)}</div>`
    + m('app-bar', { slot: 'detail-top', headline: inCode ? 'Conversation' : CHAT.entries[0]!.name, 'no-scroll': true, 'data-talk-bar': true },
      m('icon-button', { slot: 'leading', icon: symbols.arrowBack, 'icon-directional': true, 'aria-label': 'Back to the chats', 'data-talk-back': true, hidden: open && !inCode })
      + m('icon-button', { slot: 'trailing', icon: symbols.videocam, 'aria-label': 'Video call' }) + m('icon-button', { slot: 'trailing', icon: symbols.moreVert, 'aria-label': 'More' }))
    + `<div slot="detail" class="scaffold-pane scaffold-said">${inCode ? chatLog() : chatLog(CHAT.entries[0])}</div>`
    + `<div slot="detail-bottom" class="scaffold-talk__answer">${chatAnswer()}</div>`);
