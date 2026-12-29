// The scaffold's screens: a playground's figure and its code, and the whole apps a device stage shows. A module of its
// own, which the stage (device-stage.ts) and the playgrounds (component-properties.ts) both load: the playgrounds
// draw their stages as they load, so the stage cannot wait for them.
import { renderScaffold } from 'material/components/scaffold/server';
import { symbols } from '../shared/icons';
import { statusBar } from './catalog';
import type { Made } from './component-properties';
import { scaffoldStyles } from './element-styles';
import { sceneCodes } from './scene-code';

type Attributes = Record<string, string | number | boolean | undefined>;
const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const attributes = (attrs: Attributes) => Object.entries(attrs)
  .map(([name, value]) => value === true ? ` ${name}` : value === false || value === undefined ? '' : ` ${name}="${escape(String(value))}"`).join('');
const m = (name: string, attrs: Attributes = {}, content = '') => `<m-${name}${attributes(attrs)}>${content}</m-${name}>`;

// The scaffold's screens. M3's scaffold (https://m3.material.io/foundations/layout/scaffold/overview, read 2026-12-06):
// "The layout scaffold structures every piece of an adaptive layout into bars, rails, and panes"; its panes
// (https://m3.material.io/foundations/layout/scaffold/panes, read 2026-12-06) are "Fixed: Width doesn't change based on
// available space" or "Flexible", and its canonical layouts (https://m3.material.io/foundations/layout/canonical-layouts/overview,
// read 2026-12-06) are feed, list-detail and supporting pane. As M3's figures draw them, the window is the surface
// container, the status bar and the rail sit on it, and each pane is a rounded surface of its own. Each screen is
// material's <m-scaffold>, drawn on the server, in a device as wide as its breakpoint: the scaffold reads its own width,
// so the phone shows one pane and the tablet two. In list-detail a message chosen opens (src/client/catalog/scaffold.ts).
export type ScaffoldScreen = { device?: 'phone' | 'foldable' | 'tablet'; layout?: 'list-detail' | 'supporting-pane' | 'feed'; top?: boolean; bottom?: boolean; leading?: boolean; pane?: string; near?: boolean; small?: boolean; wide?: boolean; expanded?: boolean };
const SCAFFOLD_MAIL = [
  { from: 'Ali Connors', subject: 'Brunch this weekend?', time: '10:12', body: ['Are you free on Saturday? There is a new place by the river, and they keep a table for us until noon.', 'Sam and Ada are in. Bring the camera: the light on the water is lovely in the morning.'] },
  { from: 'Trevor Hansen', subject: 'Summer BBQ', time: '9:40', body: ['We are planning the BBQ for the last Sunday of June, in the garden as last year.', 'Could you bring the long table? I will sort out the grill and the drinks.'] },
  { from: 'Sandra Adams', subject: 'The photos from Lisbon', time: 'Yesterday', body: ['Here they are at last: the trams, the castle and that sunset in Alfama.', 'The album is shared with all four of us, so add yours when you can.'] },
  { from: 'Britta Holt', subject: 'Recipe to try', time: 'Mon', body: ['The lemon cake from Sunday: two eggs, a cup of yoghurt, and the zest of three lemons.', 'Forty minutes in the oven, and let it cool before the glaze.'] },
  { from: 'Jennifer Ray', subject: 'Birthday gift', time: 'Sun', body: ['Shall we all chip in for the record player Sam keeps looking at?', 'I can order it this week if everyone is in.'] },
  { from: 'Ian Rowe', subject: 'The train tickets', time: 'Sat', body: ['Booked: the 8:15 on Friday, coach C, seats 41 to 44.', 'The tickets are in the app, and I printed a copy just in case.'] },
  { from: 'Lena Park', subject: 'Book club on Thursday', time: 'Fri', body: ['We meet at mine at seven. Finish the last three chapters if you can.', 'I will make soup; bring something sweet.'] },
];
// A phone's list goes on under its bar (the owner, 2026-12-26): a tablet's pane is full with the first seven.
const SCAFFOLD_MAIL_LONG = [...SCAFFOLD_MAIL,
  { from: 'Mia Torres', subject: 'Holiday photos', time: 'Thu', body: ['The best of the lake, before I forget: the canoe, the fire, and Lee asleep in the boat.', 'Take what you like, and send me yours.'] },
  { from: 'Omar Said', subject: 'The spare keys', time: 'Thu', body: ['They are with Rosa on the second floor, in the blue envelope.', 'The plants need water on Wednesday, the fern a little more than the others.'] },
  { from: 'Priya Nair', subject: 'Concert on the 12th', time: 'Wed', body: ['I have two tickets left, in the balcony. Doors at seven.', 'Tell me before Friday, or I will ask my sister.'] },
  { from: 'Tom Berg', subject: 'Your bike is ready', time: 'Dec 15', body: ['New chain, new brake pads, and the bell rings again.', 'We are open until six, and on Saturday until noon.'] },
  { from: 'Dana Kim', subject: 'Notes from the choir', time: 'Dec 14', body: ['We start with the slow one next time, so warm up on the way.', 'The new scores are in the folder, one for each voice.'] },
];
const SCAFFOLD_PLACES = [['inbox', 'Mail', symbols.inbox], ['chat', 'Chat', symbols.chatBubble], ['meet', 'Meet', symbols.videocam]] as const;
const SCAFFOLD_TRAVEL = [['inbox', 'Explore', symbols.explore], ['saved', 'Saved', symbols.bookmark], ['photos', 'Photos', symbols.image], ['albums', 'Albums', symbols.photoLibrary]] as const;
const SCAFFOLD_FEED = [['City lights', 'The skyline at dusk', 1067], ['The castle', 'On its hill above the forest', 1040], ['The valley', 'Pines along the river', 1043], ['First snow', 'A winter morning', 1036], ['The falls', 'A walk to the waterfall', 1039], ['High ground', 'Above the clouds', 1018], ['The river', 'Through the gorge', 1015]] as const;
const SCAFFOLD_COMMENTS = [['Lily MacDonald', 'now', 'Thanks for the plan. Could we add Sintra on day two?'], ['Ziad Aouad', '23 minutes ago', 'The castle opens at nine: early is best, before the queues.'], ['Ada Vale', '1 hour ago', 'I booked the fado table for Saturday at eight.']] as const;
// The screens' titles are the app's, not the page's: paragraphs, out of the page's outline.
// One message is drawn, the first; the others are its text, which the page puts in its place when one is chosen
// (src/client/catalog/scaffold.ts). Seven drawn messages per screen were most of the page's weight.
// Back points to the list, on the start side: its arrow is mirrored in right to left (icon-directional).
const scaffoldMessage = (mail: typeof SCAFFOLD_MAIL, back: boolean, message = mail[0]!) => `<article class="scaffold-mail" data-mail="${escape(JSON.stringify(mail))}">`
  + `<div class="scaffold-mail__bar">${back ? m('icon-button', { icon: symbols.arrowBack, 'icon-directional': true, 'aria-label': 'Back to the inbox', 'data-scaffold-back': '' }) : ''}<span></span>`
  + `${m('icon-button', { icon: symbols.archive, 'aria-label': 'Archive' })}${m('icon-button', { icon: symbols.delete, 'aria-label': 'Delete' })}${m('icon-button', { icon: symbols.moreVert, 'aria-label': 'More' })}</div>`
  + `<p class="scaffold-title" data-mail-subject>${escape(message.subject)}</p><div class="scaffold-mail__from"><span class="scaffold-avatar" aria-hidden="true" data-mail-initial>${message.from.charAt(0)}</span><p><strong data-mail-from>${escape(message.from)}</strong><span data-mail-time>to me · ${escape(message.time)}</span></p></div>`
  + `<div data-mail-body>${message.body.map(line => `<p>${escape(line)}</p>`).join('')}</div>`
  + `<div class="scaffold-mail__actions">${m('button', { variant: 'tonal', icon: symbols.reply }, 'Reply')}${m('button', { variant: 'outlined', icon: symbols.share }, 'Forward')}</div></article>`;
// `alone`: one pane shows. Its list has no message chosen: that is what the message beside it would say.
const scaffoldPanes = (layout: NonNullable<ScaffoldScreen['layout']>, back: boolean, { alone = false, mail = SCAFFOLD_MAIL } = {}): string => {
  if (layout === 'feed') return `<div slot="feed" class="scaffold-pane scaffold-feed">${SCAFFOLD_FEED.map(([city, line, photo]) => m('card', { variant: 'filled' },
    `<img src="https://picsum.photos/id/${photo}/480/300" alt="" width="480" height="300" loading="lazy"><p class="scaffold-feed__name">${escape(city)}</p><p class="scaffold-feed__line">${escape(line)}</p>`)).join('')}</div>`;
  if (layout === 'supporting-pane') return '<article slot="main" class="scaffold-pane scaffold-doc"><p class="scaffold-title">Three days in Lisbon</p><p class="scaffold-doc__meta">Shared with 3 people · Edited 10 minutes ago</p>'
    + '<p class="scaffold-heading">Day one: Baixa and Alfama</p><p>The 28 tram climbs from Martim Moniz to the castle. Walk down through Alfama in the late afternoon, and stay for fado: the small houses keep a few tables for those who come early.</p>'
    + '<p class="scaffold-heading">Day two: Belém</p><p>The monastery opens at ten. Take the train along the river, and leave the tower and the custard tarts for the afternoon, when the queues are shorter.</p>'
    + '<p class="scaffold-heading">Day three: Sintra</p><p>An early train from Rossio, forty minutes. The palace gardens are best before noon.</p></article>'
    + `<aside slot="supporting" class="scaffold-pane scaffold-comments"><div class="scaffold-comments__head"><p class="scaffold-heading">Comments</p>${m('icon-button', { icon: symbols.close, 'aria-label': 'Close comments' })}</div>`
    + SCAFFOLD_COMMENTS.map(([who, when, said]) => `<div class="scaffold-comment"><div class="scaffold-mail__from"><span class="scaffold-avatar" aria-hidden="true">${who.charAt(0)}</span><p><strong>${escape(who)}</strong><span>${escape(when)}</span></p></div><p>${escape(said)}</p></div>`).join('')
    + '</aside>';
  return `<div slot="list" class="scaffold-pane scaffold-inbox">${m('list', { 'aria-label': 'Inbox', selection: 'single', value: alone ? undefined : '0' }, mail.map((message, at) => m('list-item', { value: String(at), headline: message.from, 'supporting-text': message.subject, 'trailing-text': message.time, 'leading-avatar': message.from.charAt(0) })).join(''))}</div>`
    + `<div slot="detail" class="scaffold-pane scaffold-detail">${scaffoldMessage(mail, back)}</div>`;
};
export const scaffoldScreen = (settings: ScaffoldScreen): Made => {
  const { device = 'tablet', layout = 'list-detail', top, bottom, leading, pane, near, small, wide, expanded } = settings;
  // Mail is list-detail's; the trip plans and the feed are a travel app's, with its own destinations: the bar holds
  // three, a rail all four.
  const places = layout === 'list-detail' ? SCAFFOLD_PLACES : SCAFFOLD_TRAVEL;
  const labels: Record<string, Record<string, string>> = { 'list-detail': { 'list-label': 'Inbox', 'detail-label': 'Message' }, 'supporting-pane': { 'main-label': 'Three days in Lisbon', 'supporting-label': 'Comments' }, feed: { 'feed-label': 'Places' } };
  const title = layout === 'feed' ? 'Places' : layout === 'supporting-pane' ? 'Trip plans' : 'Inbox';
  // The rail's FAB is the default 56dp one: material's rail pads its header for it (20dp each side of 96dp); the 80dp
  // medium FAB overflowed it and was cut.
  const regions = (top ? m('app-bar', { slot: 'top', headline: title, 'no-scroll': true }, m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search' })) : '')
    + (bottom ? m('navigation-bar', { slot: 'bottom', value: 'inbox', 'aria-label': 'Main' }, places.slice(0, 3).map(([value, label, icon]) => m('navigation-bar-item', { value, icon }, label)).join('')) : '')
    + (leading ? m('navigation-rail', { slot: 'leading', value: 'inbox', 'aria-label': 'Main', ...(expanded ? { expanded: true, 'expanded-width': 220 } : { 'no-toggle': true }) },
      (expanded ? m('extended-fab', { slot: 'header', icon: symbols.add, size: 'medium', variant: 'tertiary' }, layout === 'list-detail' ? 'Compose' : 'New trip')
        : m('fab', { slot: 'header', icon: layout === 'list-detail' ? symbols.edit : symbols.add, 'aria-label': layout === 'list-detail' ? 'Compose' : 'New trip', variant: 'tertiary' })) + places.map(([value, label, icon]) => m('navigation-rail-item', { value, icon }, label)).join('')) : '');
  const mail = device === 'phone' ? SCAFFOLD_MAIL_LONG : SCAFFOLD_MAIL, children = regions + scaffoldPanes(layout, device !== 'tablet', { alone: device !== 'tablet', mail });
  // Its stylesheet linked, as every element's is (element-styles.ts): a page of nine scaffolds carried nine copies.
  const scaffold = renderScaffold({ layout, ...labels[layout], ...(pane ? { pane } : {}) }, children, scaffoldStyles);
  // Its code is the same app alone in a window (the owner, 2026-12-24: "all the code"; 2026-12-29: "a complete example"):
  // the scaffold with its bars, rails and panes, their rules, and a message that opens. A window of any size may show it,
  // so its message always has Back, which is hidden while the list is beside it.
  const tree = `<m-scaffold${attributes({ layout, ...labels[layout], ...(pane ? { pane } : {}) })}>${regions + scaffoldPanes(layout, true, { mail })}</m-scaffold>`;
  const { html, ...frameworks } = sceneCodes({ markup: `<div class="property-window">${tree}</div>`, html: tree, vanilla: '', draw: () => '' });
  const camelLabels = Object.fromEntries(Object.entries(labels[layout]!).map(([name, value]) => [name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), value]));
  return { config: { layout, ...camelLabels, ...(pane ? { pane } : {}) }, markup: `<div class="property-device property-device--scaffold property-device--${device}${near ? ' property-device--near' : ''}${small ? ' property-device--small' : ''}${wide ? ' property-device--wide' : ''}"><div class="property-device__screen scaffold-screen">${statusBar}${scaffold}</div></div>`, html, frameworks };
};
/**
 * The same screens as a whole app, for a device stage's real window (src/server/device-stage.ts): one scaffold with a
 * bottom navigation bar and a navigation rail, and `navigation="auto"`, so material's scaffold shows the bar in a
 * compact window, the rail from medium, and expands the rail from large, as the window's size class says.
 */
export const scaffoldApp = (layout: NonNullable<ScaffoldScreen['layout']> = 'list-detail'): string => {
  const places = layout === 'list-detail' ? SCAFFOLD_PLACES : SCAFFOLD_TRAVEL;
  const labels: Record<string, Record<string, string>> = { 'list-detail': { 'list-label': 'Inbox', 'detail-label': 'Message' }, 'supporting-pane': { 'main-label': 'Three days in Lisbon', 'supporting-label': 'Comments' }, feed: { 'feed-label': 'Places' } };
  const title = layout === 'feed' ? 'Places' : layout === 'supporting-pane' ? 'Trip plans' : 'Inbox';
  const regions = m('app-bar', { slot: 'top', headline: title, 'no-scroll': true }, m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search' }))
    + m('navigation-bar', { slot: 'bottom', value: 'inbox', 'aria-label': 'Main' }, places.slice(0, 3).map(([value, label, icon]) => m('navigation-bar-item', { value, icon }, label)).join(''))
    + m('navigation-rail', { slot: 'leading', value: 'inbox', 'aria-label': 'Main', 'expanded-width': 220, 'no-toggle': true },
      m('fab', { slot: 'header', icon: layout === 'list-detail' ? symbols.edit : symbols.add, 'aria-label': layout === 'list-detail' ? 'Compose' : 'New trip', variant: 'tertiary' })
      + places.map(([value, label, icon]) => m('navigation-rail-item', { value, icon }, label)).join(''));
  return renderScaffold({ layout, navigation: 'auto', ...labels[layout] }, regions + scaffoldPanes(layout, true, { alone: true, mail: SCAFFOLD_MAIL_LONG }), scaffoldStyles);
};
