// The scaffold's screens: a playground's figure and its code, and the whole apps a device stage shows. A module of its
// own, which the stage (device-stage.ts) and the playgrounds (component-properties.ts) both load: the playgrounds
// draw their stages as they load, so the stage cannot wait for them. Mail is its own module (modules/mail.ts).
import { renderScaffold } from 'material/components/scaffold/server';
import { symbols } from '../shared/icons';
import { escape, m, type Attributes } from '../shared/markup';
import { statusBar } from './catalog';
import type { Made } from './component-properties';
import { scaffoldStyles } from './element-styles';
import { drawn, MAIL, written, type Rows } from './from-data';
import { mailList, mailMessage } from './modules/mail';
import { sceneCodes } from './scene-code';

// The scaffold's screens. M3's scaffold (https://m3.material.io/foundations/layout/scaffold/overview, read 2026-12-06):
// "The layout scaffold structures every piece of an adaptive layout into bars, rails, and panes"; its panes
// (https://m3.material.io/foundations/layout/scaffold/panes, read 2026-12-06) are "Fixed: Width doesn't change based on
// available space" or "Flexible", and its canonical layouts (https://m3.material.io/foundations/layout/canonical-layouts/overview,
// read 2026-12-06) are feed, list-detail and supporting pane. As M3's figures draw them, the window is the surface
// container, the status bar and the rail sit on it, and each pane is a rounded surface of its own. Each screen is
// material's <m-scaffold>, drawn on the server, in a device as wide as its breakpoint: the scaffold reads its own width,
// so the phone shows one pane and the tablet two. In list-detail a message chosen opens (data/scenes/open-message.js).
export type ScaffoldScreen = { device?: 'phone' | 'foldable' | 'tablet'; layout?: 'list-detail' | 'supporting-pane' | 'feed'; top?: boolean; bottom?: boolean; leading?: boolean; pane?: string; near?: boolean; small?: boolean; wide?: boolean; expanded?: boolean };
const SCAFFOLD_PLACES = [['inbox', 'Mail', symbols.inbox], ['chat', 'Chat', symbols.chatBubble], ['meet', 'Meet', symbols.videocam]] as const;
const SCAFFOLD_TRAVEL = [['inbox', 'Explore', symbols.explore], ['saved', 'Saved', symbols.bookmark], ['photos', 'Photos', symbols.image], ['albums', 'Albums', symbols.photoLibrary]] as const;
const SCAFFOLD_FEED = [['City lights', 'The skyline at dusk', 1067], ['The castle', 'On its hill above the forest', 1040], ['The valley', 'Pines along the river', 1043], ['First snow', 'A winter morning', 1036], ['The falls', 'A walk to the waterfall', 1039], ['High ground', 'Above the clouds', 1018], ['The river', 'Through the gorge', 1015]] as const;
const SCAFFOLD_COMMENTS = [['Lily MacDonald', 'now', 'Thanks for the plan. Could we add Sintra on day two?'], ['Ziad Aouad', '23 minutes ago', 'The castle opens at nine: early is best, before the queues.'], ['Ada Vale', '1 hour ago', 'I booked the fado table for Saturday at eight.']] as const;
const LABELS: Record<NonNullable<ScaffoldScreen['layout']>, Record<string, string>> = { 'list-detail': { 'list-label': 'Inbox', 'detail-label': 'Message' }, 'supporting-pane': { 'main-label': 'Three days in Lisbon', 'supporting-label': 'Comments' }, feed: { 'feed-label': 'Places' } };
/**
 * A layout's panes. The screens' titles are the app's, not the page's: paragraphs, out of the page's outline.
 * `alone`: one pane shows. Its list has no message chosen: that is what the message beside it would say. `inCode`: the
 * tree the code is written from, whose message the script fills.
 */
const scaffoldPanes = (layout: NonNullable<ScaffoldScreen['layout']>, { alone = false, inCode = false, rows = drawn as Rows } = {}): string => {
  if (layout === 'feed') return `<div slot="feed" class="scaffold-pane scaffold-feed">${SCAFFOLD_FEED.map(([city, line, photo]) => m('card', { variant: 'filled' },
    `<img src="https://picsum.photos/id/${photo}/480/300" alt="" width="480" height="300" loading="lazy"><p class="scaffold-feed__name">${escape(city)}</p><p class="scaffold-feed__line">${escape(line)}</p>`)).join('')}</div>`;
  if (layout === 'supporting-pane') return '<article slot="main" class="scaffold-pane scaffold-doc"><p class="scaffold-title">Three days in Lisbon</p><p class="scaffold-doc__meta">Shared with 3 people · Edited 10 minutes ago</p>'
    + '<p class="scaffold-heading">Day one: Baixa and Alfama</p><p>The 28 tram climbs from Martim Moniz to the castle. Walk down through Alfama in the late afternoon, and stay for fado: the small houses keep a few tables for those who come early.</p>'
    + '<p class="scaffold-heading">Day two: Belém</p><p>The monastery opens at ten. Take the train along the river, and leave the tower and the custard tarts for the afternoon, when the queues are shorter.</p>'
    + '<p class="scaffold-heading">Day three: Sintra</p><p>An early train from Rossio, forty minutes. The palace gardens are best before noon.</p></article>'
    + `<aside slot="supporting" class="scaffold-pane scaffold-comments"><div class="scaffold-comments__head"><p class="scaffold-heading">Comments</p>${m('icon-button', { icon: symbols.close, 'aria-label': 'Close comments' })}</div>`
    + SCAFFOLD_COMMENTS.map(([who, when, said]) => `<div class="scaffold-comment"><div class="scaffold-mail__from"><span class="scaffold-avatar" aria-hidden="true">${who.charAt(0)}</span><p><strong>${escape(who)}</strong><span>${escape(when)}</span></p></div><p>${escape(said)}</p></div>`).join('')
    + '</aside>';
  const [first] = MAIL.entries;
  return `<div slot="list" class="scaffold-pane scaffold-inbox">${mailList(rows, alone ? undefined : first!.id)}</div>`
    + `<div slot="detail" class="scaffold-pane scaffold-detail">${inCode ? mailMessage() : mailMessage(first, !alone)}</div>`;
};
export const scaffoldScreen = (settings: ScaffoldScreen): Made => {
  const { device = 'tablet', layout = 'list-detail', top, bottom, leading, pane, near, small, wide, expanded } = settings;
  // Mail is list-detail's; the trip plans and the feed are a travel app's, with its own destinations: the bar holds
  // three, a rail all four.
  const places = layout === 'list-detail' ? SCAFFOLD_PLACES : SCAFFOLD_TRAVEL;
  const title = layout === 'feed' ? 'Places' : layout === 'supporting-pane' ? 'Trip plans' : 'Inbox';
  // The rail's FAB is the default 56dp one: material's rail pads its header for it (20dp each side of 96dp); the 80dp
  // medium FAB overflowed it and was cut.
  const regions = (top ? m('app-bar', { slot: 'top', headline: title, 'no-scroll': true }, m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search' })) : '')
    + (bottom ? m('navigation-bar', { slot: 'bottom', value: 'inbox', 'aria-label': 'Main' }, places.slice(0, 3).map(([value, label, icon]) => m('navigation-bar-item', { value, icon }, label)).join('')) : '')
    + (leading ? m('navigation-rail', { slot: 'leading', value: 'inbox', 'aria-label': 'Main', ...(expanded ? { expanded: true, 'expanded-width': 220 } : { 'no-toggle': true }) },
      (expanded ? m('extended-fab', { slot: 'header', icon: symbols.add, size: 'medium', variant: 'tertiary' }, layout === 'list-detail' ? 'Compose' : 'New trip')
        : m('fab', { slot: 'header', icon: layout === 'list-detail' ? symbols.edit : symbols.add, 'aria-label': layout === 'list-detail' ? 'Compose' : 'New trip', variant: 'tertiary' })) + places.map(([value, label, icon]) => m('navigation-rail-item', { value, icon }, label)).join('')) : '');
  const attributes: Attributes = { layout, ...LABELS[layout], ...(pane ? { pane } : {}) };
  // Its stylesheet linked, as every element's is (element-styles.ts): a page of nine scaffolds carried nine copies.
  const scaffold = renderScaffold(attributes as Record<string, string>, regions + scaffoldPanes(layout, { alone: device !== 'tablet' }), scaffoldStyles);
  // Its code is the same app alone in a window (the owner, 2026-12-24: "all the code"; 2026-12-29: "a complete example"):
  // the scaffold with its bars, rails and panes, their rules, and a message that opens. A window of any size may show it,
  // so its message always has Back, which is hidden while the list is beside it.
  const tree = m('scaffold', attributes, regions + scaffoldPanes(layout, { alone: true, inCode: true, rows: written }));
  const { html, ...frameworks } = sceneCodes({ markup: `<div class="property-app-window"${layout === 'list-detail' ? ' data-inbox-app' : ''}>${tree}</div>`, html: tree, vanilla: '', draw: () => '' });
  const config = Object.fromEntries(Object.entries(attributes).map(([name, value]) => [name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()), value]));
  return { config, markup: `<div class="property-device property-device--scaffold property-device--${device}${near ? ' property-device--near' : ''}${small ? ' property-device--small' : ''}${wide ? ' property-device--wide' : ''}"><div class="property-device__screen scaffold-screen">${statusBar}${scaffold}</div></div>`, html, frameworks };
};
/**
 * The same screens as a whole app, for a device stage's real window (src/server/device-stage.ts): one scaffold with a
 * bottom navigation bar and a navigation rail, and `navigation="auto"`, so material's scaffold shows the bar in a
 * compact window, the rail from medium, and expands the rail from large, as the window's size class says.
 */
export const scaffoldApp = (layout: NonNullable<ScaffoldScreen['layout']> = 'list-detail'): string => {
  const places = layout === 'list-detail' ? SCAFFOLD_PLACES : SCAFFOLD_TRAVEL;
  const title = layout === 'feed' ? 'Places' : layout === 'supporting-pane' ? 'Trip plans' : 'Inbox';
  const regions = m('app-bar', { slot: 'top', headline: title, 'no-scroll': true }, m('icon-button', { slot: 'trailing', icon: symbols.search, 'aria-label': 'Search' }))
    + m('navigation-bar', { slot: 'bottom', value: 'inbox', 'aria-label': 'Main' }, places.slice(0, 3).map(([value, label, icon]) => m('navigation-bar-item', { value, icon }, label)).join(''))
    + m('navigation-rail', { slot: 'leading', value: 'inbox', 'aria-label': 'Main', 'expanded-width': 220, 'no-toggle': true },
      m('fab', { slot: 'header', icon: layout === 'list-detail' ? symbols.edit : symbols.add, 'aria-label': layout === 'list-detail' ? 'Compose' : 'New trip', variant: 'tertiary' })
      + places.map(([value, label, icon]) => m('navigation-rail-item', { value, icon }, label)).join(''));
  return renderScaffold({ layout, navigation: 'auto', ...LABELS[layout] }, regions + scaffoldPanes(layout, { alone: true }), scaffoldStyles);
};
