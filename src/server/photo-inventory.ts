// Collects every photo and album cover slot (id, width, height) used across the site:
// SSR overview pages, catalog cards, and interactive playgrounds. Both scripts/photos.ts
// (source download into assets/photos/) and scripts/build-photos.ts (AVIF/WebP/JPEG build
// into dist/photos/) read from this inventory so nothing drifts out of sync.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { carouselPhotos } from '../shared/carousel-photos';
import { carouselPlaces } from '../shared/carousel-places';
import { photosIn, photoSlotKey, type PhotoSlot } from '../shared/photo-urls';
import { PLACES } from '../shared/town-places';
import { addonSlugs } from '../shared/addons';
import { componentSlugs } from '../shared/components';
import { hasPropertyOverview, playgroundHero, propertyOverview } from './component-properties';

const root = resolve(import.meta.dir, '../..');

export { photoSlotKey, type PhotoSlot };

/** Every unique (id, width, height) slot referenced by rendered previews across the site. */
export function collectPhotoSlots(): PhotoSlot[] {
  const slots = new Map<string, PhotoSlot>();
  const add = (id: number | string, width: number, height: number, url?: string) => {
    const key = photoSlotKey(id, width, height);
    if (!slots.has(key)) slots.set(key, { id, width, height, ...(url ? { url } : {}) });
  };
  const scanText = (text: string) => {
    for (const { id, width, height, url } of photosIn(text)) add(id, width, height, url);
  };

  // 1. Every SSR-rendered overview hero and property overview (captures template-generated URLs too).
  for (const slug of [...componentSlugs, ...addonSlugs]) {
    const hero = playgroundHero(slug);
    if (hero) scanText(hero);
    if (hasPropertyOverview(slug)) {
      const overview = propertyOverview(slug, { playground: '', develop: '', codeIcon: '', playIcon: '' }, slug);
      scanText(overview.html);
    }
  }

  // 2. All overview JSON files, the data the examples import, client catalog scenes, and shared playground content modules.
  const dirs = ['data/overview', 'assets/playground', 'src/client/catalog', 'src/shared/content'];
  for (const dir of dirs) {
    const fullDir = resolve(root, dir);
    for (const file of readdirSync(fullDir)) {
      if (!file.endsWith('.json') && !file.endsWith('.ts')) continue;
      scanText(readFileSync(resolve(fullDir, file), 'utf8'));
    }
  }

  // 3. Explicit dynamic builders that construct picsum URLs with template variables.
  for (const place of carouselPlaces) add(place.id, 400, 296);
  for (const place of PLACES) for (const [id] of place.photos) add(id, 320, 240);
  const carouselSizes: readonly [number, number][] = [[560, 376], [800, 536], [640, 960]];
  for (const photo of carouselPhotos('hero')) {
    for (const [w, h] of carouselSizes) add(photo.id, w, h);
  }
  // bottom-sheet.ts, list.ts, side-sheet.ts playground sets
  for (const id of [1005, 1027, 338]) add(id, 80, 80);
  for (const id of [429, 453, 482, 530, 958, 803, 106, 312, 1011]) add(id, 112, 112);
  add(445, 88, 88);

  return [...slots.values()].sort((a, b) => byId(a.id, b.id) || a.width - b.width || a.height - b.height);
}

/** The photos by number, then the covers. */
export const byId = (a: number | string, b: number | string) => (typeof a === 'number' && typeof b === 'number' ? a - b : typeof a === typeof b ? String(a).localeCompare(String(b)) : typeof a === 'number' ? -1 : 1);

/** Largest width and height needed per photo id so sharp never upscales when cropping, and a cover's address. */
export function photoSourceSizes(slots: readonly PhotoSlot[]): Map<number | string, { width: number; height: number; url?: string }> {
  const sizes = new Map<number | string, { width: number; height: number; url?: string }>();
  for (const { id, width, height, url } of slots) {
    const current = sizes.get(id);
    if (!current) sizes.set(id, { width, height, ...(url ? { url } : {}) });
    else sizes.set(id, { ...current, width: Math.max(current.width, width), height: Math.max(current.height, height) });
  }
  return sizes;
}
