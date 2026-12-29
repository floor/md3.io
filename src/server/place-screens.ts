// What an app shows at each of its destinations, beside a navigation bar, a rail, a drawer or tabs (the `places` template):
// a list whose rows lead with a photo, an icon or who it is from; album cards; or a wall of photos, day by day. After M3's
// own figures: albums under tabs and a music app over its bar (https://m3.material.io/components/tabs/guidelines and
// https://m3.material.io/components/navigation-bar/guidelines, captured 2026-12-17).
import { albumOf, clock, trackOf } from '../shared/albums';
import { symbols } from '../shared/icons';
import { escape, m } from '../shared/markup';
import { appScreen } from './app-screen';

type Icon = keyof typeof symbols;
/** A headline, a line about it, what ends the row, and the photo (its number) or the icon it leads with. */
export type Row = readonly [headline: string, text: string, end?: string, picture?: number | Icon];
/** A day, and its photos: each its number and what it shows. */
type Day = readonly [day: string, photos: readonly (readonly [id: number, alt: string])[]];
/** Rows; or `people`, whose first letter leads the row; `cards`, a photo over each headline, the first across the
 *  screen if `featured`; `photos`, by day; `albums` by their titles, their covers as cards that `open` their page or only
 *  show; or `tracks`, each a song and its album (src/shared/albums.ts). */
export type Place = readonly Row[] | { people: readonly Row[] } | { cards: readonly Row[]; featured?: boolean } | { photos: readonly Day[] }
  | { albums: readonly string[]; open?: boolean } | { tracks: readonly (readonly [song: string, album: string])[] };

const picsum = (id: number, width: number, height = width) => `https://picsum.photos/id/${id}/${width}/${height}`;
const leading = (picture?: number | Icon): Record<string, string> => (picture === undefined ? {} : typeof picture === 'number' ? { 'leading-image': picsum(picture, 112) } : { 'leading-icon': symbols[picture] });

/** One destination's content, the element its choice shows (data/scenes/show-place.js). */
export function placeContent(name: string, label: string, place: Place, hidden: boolean): string {
  const rest = { 'data-for': name, ...(hidden ? { hidden: true } : {}) }, attributes = ` data-for="${name}"${hidden ? ' hidden' : ''}`;
  const list = (rows: readonly Row[], lead: (row: Row) => Record<string, string>) => m('list', { 'aria-label': label, selection: 'none', ...rest },
    rows.map(row => m('list-item', { headline: row[0], 'supporting-text': row[1], ...(row[2] ? { 'trailing-text': row[2] } : {}), ...lead(row) })).join(''));
  if ('people' in place) return list(place.people, ([headline]) => ({ 'leading-avatar': headline.replace(/^To (the )?/, '').charAt(0).toUpperCase() }));
  const covers = (cards: readonly { headline: string; subhead: string; src: string }[], featured = false, clickable = false) => `<div class="property-covers${featured ? ' property-covers--featured' : ''}"${attributes}>${cards.map(({ src, ...card }) => m('card', { variant: 'filled', 'heading-level': 2, ...(clickable ? { clickable } : {}), ...card }, `<img slot="media" src="${src}" alt="">`)).join('')}</div>`;
  if ('cards' in place) return covers(place.cards.map(([headline, subhead, , id]) => ({ headline, subhead, src: picsum(id as number, 320) })), place.featured);
  if ('albums' in place) return covers(place.albums.map(albumOf).map(({ title, artist, large }) => ({ headline: title, subhead: artist, src: large })), false, place.open);
  if ('tracks' in place) return m('list', { 'aria-label': label, selection: 'none', ...rest }, place.tracks.map(([song, on]) => trackOf(song, on)).map(({ title, artist, album, length, small }) => m('list-item', { headline: title, 'supporting-text': `${artist} · ${album}`, 'trailing-text': clock(length), 'leading-image': small })).join(''));
  if ('photos' in place) return `<div class="property-days"${attributes}>${place.photos.map(([day, photos]) => `<p class="property-days__day">${escape(day)}</p><div class="property-saved__grid">${photos.map(([id, alt]) => `<img src="${picsum(id, 320)}" alt="${escape(alt)}" width="320" height="320">`).join('')}</div>`).join('')}</div>`;
  return list(place as readonly Row[], row => leading(row[3]));
}

/** The albums whose cards open, for the app's `data-library`; and the page they open, which holds the one pressed
 *  (data/scenes/open-album.js). */
export function albumPage(places: readonly Place[]): { data: string; page: string } {
  const place = places.find(one => 'albums' in one && one.open) as { albums: readonly string[] } | undefined;
  if (!place) return { data: '', page: '' };
  const albums = place.albums.map(albumOf).map(({ title, artist, year, songs }) => ({ title, about: `${artist} · ${year}`, songs: songs.map(([song, length]) => [song, clock(length)] as const) }));
  const [first] = albums;
  return {
    data: ` data-library="${escape(JSON.stringify(albums))}"`,
    page: `<div class="property-album" data-album-page hidden>${appScreen({ main: `<div class="property-album__head"><div class="property-album__cover" data-cover></div>`
      + `<div class="property-album__about" data-fades><p class="property-album__title" data-album-title>${escape(first!.title)}</p><p data-album-about>${escape(first!.about)}</p>`
      + `${m('icon-button', { variant: 'filled', size: 'm', width: 'wide', toggle: true, icon: symbols.playArrow, 'selected-icon': symbols.pauseFill, 'aria-label': 'Play', 'data-listen': true })}</div></div>`
      + `<div class="property-album__songs" data-fades>${m('list', { 'aria-label': first!.title, selection: 'single' }, first!.songs.map(([headline, length], at) => m('list-item', { value: String(at), headline, 'trailing-text': length })).join(''))}</div>` })}`
      + `<div class="property-album__back" data-fades>${m('icon-button', { icon: symbols.arrowBack, 'aria-label': 'Back to the library', 'data-back': true })}</div></div>`,
  };
}
