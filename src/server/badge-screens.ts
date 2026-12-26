// The badge page's news app in a device stage: an app bar has room for a dot alone, on the icon that opens what is new
// (https://m3.material.io/components/badges/guidelines, read 2026-12-26). Its messaging apps are in chat-screens.ts; what
// a press does is in src/client/catalog/badge-app.ts.
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';

const STORIES = [['The waterfall is open again', 'Travel · 4 min', 1039], ['A tram line turns a hundred', 'City · 6 min', 670], ['What the forest keeps cool', 'Science · 8 min', 919], ['Up at five for the skyline', 'Photography · 3 min', 1067], ['The fjord road, slowly', 'Travel · 9 min', 1015], ['Moss, and why it matters', 'Science · 5 min', 803], ['A quiet month on the lake', 'Travel · 7 min', 1011]] as const;
const UPDATES = [['Ada Vale answered you', 'I took the same tram last spring', '9:24'], ['A new story by Lee Chen', 'The waterfall is open again', '8:10'], ['Your weekly reading', 'Five stories, 31 minutes', 'Mon'], ['Omar Said follows you', 'Reads about science', 'Sun']] as const;

/** `button` opens the updates, `badge` says there are some: the page's own elements. */
export const newsApp = (button: string, badge: string) => `<div class="property-app property-app--scaffold property-app--news" data-playground-set data-news-app>${appScreen({
  // The bar takes its actions into its own root, which the site's styles do not reach. The dot is in the icon's corner.
  top: appBar('Today', undefined, [['search', 'Search'], `<span slot="trailing" style="position:relative;display:inline-flex">${button}<span style="position:absolute;inset-block-start:10px;inset-inline-end:10px;display:flex;pointer-events:none">${badge}</span></span>`]),
  main: m('list', { 'aria-label': 'Stories', selection: 'none' }, STORIES.map(([headline, text, id]) => m('list-item', { value: headline, headline, 'supporting-text': text, 'leading-image': `https://picsum.photos/id/${id}/112/112` })).join('')) })}`
  + `<div class="property-saved property-app--scaffold" data-updates hidden>${appScreen({ top: appBar('Updates', ['arrowBack', 'Back to today', { 'data-updates-back': true }]),
    main: m('list', { 'aria-label': 'Updates', selection: 'none' }, UPDATES.map(([headline, text, time]) => m('list-item', { value: headline, headline, 'supporting-text': text, 'trailing-text': time, 'leading-avatar': headline.charAt(0) })).join('')) })}</div></div>`;
