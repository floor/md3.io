// The apps the tooltip page shows in a device stage: a photo library with something new to explain, a player, a message and
// a note, whose icon buttons are each named by a tooltip. The page's own tooltip shows as it opens, in place
// (src/client/catalog/tooltip-over.ts); the others are the element, on hover, focus or touch (tooltip-app.ts). What each
// says and where it stands follows https://m3.material.io/components/tooltips/guidelines (read 2026-12-26): a plain one
// names a button without text, above it, or below it in an app bar; a rich one explains, below its element's end.
import { symbols } from '../shared/icons';
import { m } from '../shared/markup';
import { appBar, appScreen } from './app-screen';
import { mailMessages, noteApp } from './message-screens';

const app = (name: string, tips: 'top' | 'bottom', screen: string, tooltip: string, rest = '') =>
  `<div class="property-app property-app--scaffold property-app--tips${rest}" data-tip-app="${name}" data-tips="${tips}">${screen}${tooltip}</div>`;
const image = (id: number, width: number, height: number, alt: string, rest = '') => `<img src="https://picsum.photos/id/${id}/${width}/${height}" alt="${alt}" width="${width}" height="${height}"${rest}>`;

const LIBRARY = [[1011, 'Lake', 'A canoe on a turquoise lake'], [634, 'Forest', 'Pines in the mist'], [1067, 'City', 'A city at sunset, from above'], [1015, 'Lake', 'A fjord seen from its cliff'], [919, 'Forest', 'Tall straight trunks'], [670, 'City', 'A red tram in a busy street'],
  [873, 'Lake', 'A lake between snowy mountains'], [57, 'City', 'An empty street between brick houses'], [1039, 'Forest', 'A waterfall in a green valley'], [871, 'Lake', 'A blue cove between rocks'], [803, 'Forest', 'Young leaves on a mossy branch'], [520, 'City', 'A bridge at the end of a street'],
  [1051, 'Lake', 'A wooden jetty on a misty lake'], [977, 'Forest', 'A mushroom in the moss'], [898, 'City', 'A tower in the evening']] as const;
/** A photo library, and a button for what is new in it: the rich tooltip says what it does, and does it. */
const photosApp = (tooltip: string) => app('photos', 'bottom', appScreen({ top: appBar('Photos'),
  main: `<div class="property-library__bar">${m('button', { variant: 'tonal', icon: symbols.explore, 'data-tip-target': true }, 'Group by place')}</div><div class="property-library" data-library>`
    + `${['Lake', 'Forest', 'City'].map(place => `<p class="property-library__place" data-heading="${place}" hidden>${place}</p>`).join('')}${LIBRARY.map(([id, place, alt]) => image(id, 240, 240, alt, ` data-place="${place}"`)).join('')}</div>` }), tooltip, ' property-app--library');

/** The music the players hold (the icon button's, src/client/catalog/player.ts, too). */
export const TRACKS = [{ title: 'One More Time', artist: 'Daft Punk', length: 320, cover: 'https://picsum.photos/id/158/320/320', alt: 'Beams of light over a crowd' },
  { title: 'Around the World', artist: 'Daft Punk', length: 429, cover: 'https://picsum.photos/id/452/320/320', alt: 'A crowd, arms raised, in front of a lit stage' },
  { title: 'Digital Love', artist: 'Daft Punk', length: 298, cover: 'https://picsum.photos/id/39/320/320', alt: 'A record on a turntable' },
  { title: 'Voyager', artist: 'Daft Punk', length: 227, cover: 'https://picsum.photos/id/537/320/320', alt: 'A shooting star in the Milky Way' }] as const;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
/** A player: five buttons without text, so each has a tooltip. In a wide window it is
 *  a bar under the songs it plays. */
const playerApp = (tooltip: string) => {
  const [track] = TRACKS, button = (icon: keyof typeof symbols, label: string, rest: Record<string, string | boolean> = {}) => m('icon-button', { icon: symbols[icon], 'aria-label': label, ...rest });
  return app('player', 'top', appScreen({ main: `<div class="property-now" data-now data-tracks="${JSON.stringify(TRACKS).replaceAll('"', '&quot;')}"><div class="property-now__queue"><div class="property-now__mix">${image(39, 180, 180, '')}<div><strong>Evening mix</strong><span>4 songs, 21 minutes</span></div></div>`
    + `${m('list', { 'aria-label': 'Evening mix', selection: 'single', value: '0', 'data-queue': true }, TRACKS.map(({ title, artist, length, cover }, at) => m('list-item', { value: String(at), headline: title, 'supporting-text': artist, 'trailing-text': clock(length), 'leading-image': cover.replace('/320/320', '/112/112'), ...(at ? {} : { selected: true }) })).join(''))}</div>`
    + `<div class="property-now__bar"><img data-player="cover" src="${track.cover}" width="320" height="320" alt="${track.alt}">`
    + `<div class="property-now__track"><strong data-player="title">${track.title}</strong><span data-player="artist">${track.artist}</span></div>`
    + `<div>${m('slider', { value: 72, min: 0, max: track.length, size: 'XS', 'aria-label': 'Position' })}<div class="property-player__times"><span data-player="time">1:12</span><span data-player="total">5:20</span></div></div>`
    + `<div class="property-now__controls">${button('heart', 'Like', { toggle: true, selected: true, 'selected-icon': symbols.heartFill })}${button('skipPreviousFill', 'Previous')}${button('playArrowFill', 'Play', { variant: 'filled', size: 'm', width: 'wide' })}${button('skipNextFill', 'Next')}`
    + `${button('playlistAdd', 'Add to playlist', { toggle: true, 'selected-icon': symbols.check, 'data-tip-target': true })}</div></div></div>` }), tooltip, ' property-app--player');
};

/** A message, its actions in the app bar: their tooltips stand under them. */
const mailApp = (tooltip: string) => app('mail', 'bottom', appScreen({ top: appBar('', ['arrowBack', 'Back to the inbox'],
  [['archive', 'Archive', { 'data-next': true, 'data-tip-target': true }], ['delete', 'Delete', { 'data-next': true }], ['markEmailUnread', 'Mark as unread', { 'data-next': true }]]), main: mailMessages }), tooltip, ' property-mail');

/** The toolbar page's note: its toolbar's tooltips stand above it. */
const formatApp = (tooltip: string, toolbar: string) => noteApp(toolbar.replace('<m-icon-button', '<m-icon-button data-tip-target')).replace('<div class="property-app ', '<div data-tip-app="note" data-tips="top" class="property-app property-app--tips ').replace(/<\/div>$/, `${tooltip}</div>`);

export const FORMATTING = { variant: 'docked', ariaLabel: 'Formatting', items: [{ icon: 'bold', ariaLabel: 'Bold', toggle: true }, { icon: 'italic', ariaLabel: 'Italic', toggle: true }, { icon: 'underline', ariaLabel: 'Underline', toggle: true }, { icon: 'formatColorText', ariaLabel: 'Text color', toggle: true }, { icon: 'undo', ariaLabel: 'Undo' }] };
export const TOOLTIP_APPS = { photos: photosApp, player: playerApp, mail: mailApp, note: formatApp } satisfies Record<string, (tooltip: string, toolbar: string) => string>;
