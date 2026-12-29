// What an app shows at each of its destinations, beside a navigation bar, a rail, a drawer or tabs (the `places` template):
// a list whose rows lead with a photo, an icon or who it is from; album cards; or a wall of photos, day by day. After M3's
// own figures: albums under tabs and a music app over its bar (https://m3.material.io/components/tabs/guidelines and
// https://m3.material.io/components/navigation-bar/guidelines, captured 2026-12-17).
import { symbols } from '../shared/icons';
import { escape, m } from '../shared/markup';
import { coverUrl } from '../shared/photo-urls';
import { appScreen } from './app-screen';

type Icon = keyof typeof symbols;
type Cover = `${string}/${string}`;
type Picture = number | Cover | Icon;
/** A headline, a line about it, what ends the row, and the photo (its number), the album cover (its path) or the icon it leads with. */
export type Row = readonly [headline: string, text: string, end?: string, picture?: Picture];
/** A day, and its photos: each its number and what it shows. */
type Day = readonly [day: string, photos: readonly (readonly [id: number, alt: string])[]];
/** A song of an album, and how long it is. */
type Song = readonly [title: string, length: string];
/** Rows; or `people`, whose first letter leads the row; `cards`, a photo over each headline, the first across the
 *  screen if `featured`, each opening its page where there are `songs`; `photos`, by day. */
export type Place = readonly Row[] | { people: readonly Row[] } | { cards: readonly Row[]; featured?: boolean; songs?: Record<string, readonly Song[]> } | { photos: readonly Day[] };

const picsum = (id: number, width: number, height = width) => `https://picsum.photos/id/${id}/${width}/${height}`;
const isCover = (picture?: Picture): picture is Cover => typeof picture === 'string' && picture.includes('/');
const leading = (picture?: Picture): Record<string, string> => (picture === undefined ? {} : typeof picture === 'number' ? { 'leading-image': picsum(picture, 112) }
  : isCover(picture) ? { 'leading-image': coverUrl(picture, 'small') } : { 'leading-icon': symbols[picture] });

/** One destination's content, the element its choice shows (data/scenes/show-place.js). */
export function placeContent(name: string, label: string, place: Place, hidden: boolean): string {
  const rest = { 'data-for': name, ...(hidden ? { hidden: true } : {}) }, attributes = ` data-for="${name}"${hidden ? ' hidden' : ''}`;
  const list = (rows: readonly Row[], lead: (row: Row) => Record<string, string>) => m('list', { 'aria-label': label, selection: 'none', ...rest },
    rows.map(row => m('list-item', { headline: row[0], 'supporting-text': row[1], ...(row[2] ? { 'trailing-text': row[2] } : {}), ...lead(row) })).join(''));
  if ('people' in place) return list(place.people, ([headline]) => ({ 'leading-avatar': headline.replace(/^To (the )?/, '').charAt(0).toUpperCase() }));
  if ('cards' in place) return `<div class="property-covers${place.featured ? ' property-covers--featured' : ''}"${attributes}>${place.cards.map(([headline, text, , id]) => m('card', { variant: 'filled', ...(place.songs ? { clickable: true } : {}), headline, subhead: text }, `<img slot="media" src="${isCover(id) ? coverUrl(id) : picsum(id as number, 320)}" alt="">`)).join('')}</div>`;
  if ('photos' in place) return `<div class="property-days"${attributes}>${place.photos.map(([day, photos]) => `<p class="property-days__day">${escape(day)}</p><div class="property-saved__grid">${photos.map(([id, alt]) => `<img src="${picsum(id, 320)}" alt="${escape(alt)}" width="320" height="320">`).join('')}</div>`).join('')}</div>`;
  return list(place as readonly Row[], row => leading(row[3]));
}

/** The albums whose cards open, for the app's `data-library`; and the page they open, which holds the one pressed
 *  (data/scenes/open-album.js). */
export function albumPage(places: readonly Place[]): { data: string; page: string } {
  const place = places.find(one => 'cards' in one && one.songs) as { cards: readonly Row[]; songs: Record<string, readonly Song[]> } | undefined;
  if (!place) return { data: '', page: '' };
  const albums = place.cards.map(([title, artist, year]) => ({ title, about: [artist, year].filter(Boolean).join(' · '), songs: place.songs[title]! }));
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
