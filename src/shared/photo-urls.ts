// The pictures the examples show, by the address their code keeps: a Lorem Picsum photo, or an album's cover from Radiooooo.
// The site itself serves its own files for both (scripts/photos.ts, scripts/build-photos.ts, src/server/photos.ts).
export interface PhotoSlot {
  id: number | string;
  width: number;
  height: number;
  /** Where a cover comes from. */
  url?: string;
}

const COVERS = 'https://asset.radiooooo.com/cover/';
/** The widths Radiooooo serves a cover in. */
const COVER_SIZES = { small: 140, large: 400 } as const;

/** A cover's address, from its own path: country, decade and file. */
export const coverUrl = (path: string, size: keyof typeof COVER_SIZES = 'large') => `${COVERS}${path.replace(/[^/]+$/, `${size}/$&`)}`;

export const PHOTO_URLS = /https:\/\/(?:picsum\.photos\/id\/(\d+)\/(\d+)\/(\d+)|asset\.radiooooo\.com\/cover\/[A-Z]+\/\d+\/(small|large)\/([\w-]+)\.(?:jpe?g|png|webp))/g;
export const hasPhoto = (text: string) => text.includes('picsum.photos/id/') || text.includes(COVERS);
export const photoSlotKey = (id: number | string, width: number, height: number): string => `${id}/${width}/${height}`;

/** Every picture a text names. */
export function* photosIn(text: string): Generator<PhotoSlot> {
  for (const [url, id, width, height, size, cover] of text.matchAll(PHOTO_URLS)) {
    if (!cover) yield { id: Number(id), width: Number(width), height: Number(height) };
    else yield { id: cover, width: COVER_SIZES[size as 'small'], height: COVER_SIZES[size as 'small'], url: url.replace('/small/', '/large/') };
  }
}

/** The key of the picture this address is, and nothing else. */
export function photoKeyOf(url: string): string | null {
  const [slot, more] = [...photosIn(url)];
  return slot && !more && url.replace(PHOTO_URLS, '') === '' ? photoSlotKey(slot.id, slot.width, slot.height) : null;
}
