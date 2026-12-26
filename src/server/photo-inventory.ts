// Collects every Lorem Picsum photo slot (id, width, height) used across the site:
// SSR overview pages, catalog cards, and interactive playgrounds. Both scripts/photos.ts
// (source download into assets/photos/) and scripts/build-photos.ts (AVIF/WebP/JPEG build
// into dist/photos/) read from this inventory so nothing drifts out of sync.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { carouselPhotos } from '../shared/carousel-photos';
import { carouselPlaces } from '../shared/carousel-places';
import { PLACES } from '../shared/town-places';
import { addonSlugs } from '../shared/addons';
import { componentSlugs } from '../shared/components';
import { hasPropertyOverview, playgroundHero, propertyOverview } from './component-properties';

const root = resolve(import.meta.dir, '../..');
const PICSUM_URL = /https:\/\/picsum\.photos\/id\/(\d+)\/(\d+)\/(\d+)/g;

export interface PhotoSlot {
  id: number;
  width: number;
  height: number;
}

export const photoSlotKey = (id: number, width: number, height: number): string => `${id}/${width}/${height}`;

/** Every unique (id, width, height) slot referenced by rendered previews across the site. */
export function collectPhotoSlots(): PhotoSlot[] {
  const slots = new Map<string, PhotoSlot>();
  const add = (id: number, width: number, height: number) => {
    const key = photoSlotKey(id, width, height);
    if (!slots.has(key)) slots.set(key, { id, width, height });
  };
  const scanText = (text: string) => {
    for (const match of text.matchAll(PICSUM_URL)) {
      add(Number(match[1]), Number(match[2]), Number(match[3]));
    }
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

  // 2. All overview JSON files, client catalog scenes, and shared playground content modules.
  const dirs = ['data/overview', 'src/client/catalog', 'src/shared/content'];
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

  return [...slots.values()].sort((a, b) => a.id - b.id || a.width - b.width || a.height - b.height);
}

/** Largest width and height needed per picsum photo id so sharp never upscales when cropping. */
export function photoSourceSizes(slots: readonly PhotoSlot[]): Map<number, { width: number; height: number }> {
  const byId = new Map<number, { width: number; height: number }>();
  for (const { id, width, height } of slots) {
    const current = byId.get(id);
    if (!current) byId.set(id, { width, height });
    else byId.set(id, { width: Math.max(current.width, width), height: Math.max(current.height, height) });
  }
  return byId;
}
