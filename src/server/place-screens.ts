// What an app shows at each of its destinations, beside a navigation bar, a rail, a drawer or tabs (the `places` template):
// a list whose rows lead with a photo, an icon or who it is from; album cards; or a wall of photos, day by day. After M3's
// own figures: albums under tabs and a music app over its bar (https://m3.material.io/components/tabs/guidelines and
// https://m3.material.io/components/navigation-bar/guidelines, captured 2026-12-17).
import { symbols } from '../shared/icons';
import { escape, m } from '../shared/markup';

type Icon = keyof typeof symbols;
/** A headline, a line about it, what ends the row, and the photo (its number) or the icon it leads with. */
export type Row = readonly [headline: string, text: string, end?: string, picture?: number | Icon];
/** A day, and its photos: each its number and what it shows. */
type Day = readonly [day: string, photos: readonly (readonly [id: number, alt: string])[]];
/** Rows; or `people`, whose first letter leads the row; `cards`, a photo over each headline, the first across the
 *  screen if `featured`; `photos`, by day. */
export type Place = readonly Row[] | { people: readonly Row[] } | { cards: readonly Row[]; featured?: boolean } | { photos: readonly Day[] };

const picsum = (id: number, width: number, height = width) => `https://picsum.photos/id/${id}/${width}/${height}`;
const leading = (picture?: number | Icon): Record<string, string> => (picture === undefined ? {} : typeof picture === 'number' ? { 'leading-image': picsum(picture, 112) } : { 'leading-icon': symbols[picture] });

/** One destination's content, the element its choice shows (data/scenes/show-place.js). */
export function placeContent(name: string, label: string, place: Place, hidden: boolean): string {
  const rest = { 'data-for': name, ...(hidden ? { hidden: true } : {}) }, attributes = ` data-for="${name}"${hidden ? ' hidden' : ''}`;
  const list = (rows: readonly Row[], lead: (row: Row) => Record<string, string>) => m('list', { 'aria-label': label, selection: 'none', ...rest },
    rows.map(row => m('list-item', { headline: row[0], 'supporting-text': row[1], ...(row[2] ? { 'trailing-text': row[2] } : {}), ...lead(row) })).join(''));
  if ('people' in place) return list(place.people, ([headline]) => ({ 'leading-avatar': headline.replace(/^To (the )?/, '').charAt(0).toUpperCase() }));
  if ('cards' in place) return `<div class="property-covers${place.featured ? ' property-covers--featured' : ''}"${attributes}>${place.cards.map(([headline, text, , id]) => m('card', { variant: 'filled', headline, subhead: text }, `<img slot="media" src="${picsum(id as number, 320)}" alt="">`)).join('')}</div>`;
  if ('photos' in place) return `<div class="property-days"${attributes}>${place.photos.map(([day, photos]) => `<p class="property-days__day">${escape(day)}</p><div class="property-saved__grid">${photos.map(([id, alt]) => `<img src="${picsum(id, 320)}" alt="${escape(alt)}" width="320" height="320">`).join('')}</div>`).join('')}</div>`;
  return list(place as readonly Row[], row => leading(row[3]));
}
