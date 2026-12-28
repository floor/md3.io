// Build content-hashed 1x and 2x AVIF, WebP, and JPEG variants into dist/photos/
// from committed sources in assets/photos/, and write dist/photo-manifest.json.
// Never fetches from the network at build time.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { cpus } from 'node:os';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { carouselPlaces, picsum } from '../src/shared/carousel-places';
import { collectPhotoSlots, photoSlotKey, type PhotoSlot } from '../src/server/photo-inventory';
import { TRACKS } from '../src/server/tooltip-screens';

const root = resolve(import.meta.dir, '..');
const sourceDir = resolve(root, 'assets/photos');
const outDir = resolve(root, 'dist/photos');
const manifestPath = resolve(root, 'dist/photo-manifest.json');

// Bump if encoder quality/effort settings change so cached dist/photos/ files rebuild.
const ENCODER_VERSION = 'v2-avif45-webp66-jpg74-e3';

export interface PhotoManifestEntry {
  srcHash: string;
  w1: number;
  h1: number;
  w2: number;
  h2: number;
  avif1: string;
  avif2: string;
  webp1: string;
  webp2: string;
  jpg1: string;
  jpg2: string;
}

export interface PhotoManifest {
  version: string;
  slots: Record<string, PhotoManifestEntry>;
}

const shortHash = (bytes: Buffer | Uint8Array): string =>
  createHash('sha256').update(bytes).digest('hex').slice(0, 10);

async function encodeAndWrite(
  source: Buffer,
  id: number,
  width: number,
  height: number,
  density: 1 | 2,
): Promise<{ avif: string; webp: string; jpg: string }> {
  const resized = sharp(source).rotate().resize(width, height, { fit: 'cover', position: 'centre' });
  const [avifBuf, webpBuf, jpgBuf] = await Promise.all([
    resized.clone().avif({ quality: density === 1 ? 45 : 42, effort: 3 }).toBuffer(),
    resized.clone().webp({ quality: density === 1 ? 66 : 62, effort: 4 }).toBuffer(),
    resized.clone().jpeg({ quality: density === 1 ? 74 : 70, mozjpeg: true }).toBuffer(),
  ]);

  const writeOne = async (buf: Buffer, ext: 'avif' | 'webp' | 'jpg'): Promise<string> => {
    const filename = `${id}-${width}x${height}.${shortHash(buf)}.${ext}`;
    const full = resolve(outDir, filename);
    if (!existsSync(full)) await writeFile(full, buf);
    return `/dist/photos/${filename}`;
  };

  const [avif, webp, jpg] = await Promise.all([
    writeOne(avifBuf, 'avif'),
    writeOne(webpBuf, 'webp'),
    writeOne(jpgBuf, 'jpg'),
  ]);
  return { avif, webp, jpg };
}

function entryFilesExist(entry: PhotoManifestEntry): boolean {
  return [entry.avif1, entry.avif2, entry.webp1, entry.webp2, entry.jpg1, entry.jpg2]
    .every(url => existsSync(resolve(root, url.slice(1))));
}

async function main() {
  const started = performance.now();
  await mkdir(outDir, { recursive: true });

  const slots = collectPhotoSlots();
  let previous: PhotoManifest | null = null;
  if (existsSync(manifestPath)) {
    try {
      const parsed = JSON.parse(await readFile(manifestPath, 'utf8')) as PhotoManifest;
      if (parsed.version === ENCODER_VERSION) previous = parsed;
    } catch {
      previous = null;
    }
  }

  // Load each unique source JPEG once and hash it.
  const sourceCache = new Map<number, { buf: Buffer; hash: string }>();
  const uniqueIds = [...new Set(slots.map(slot => slot.id))];
  for (const id of uniqueIds) {
    const file = resolve(sourceDir, `${id}.jpg`);
    if (!existsSync(file)) {
      throw new Error(`Missing source photo ${file}. Run \`bun run photos\` to download it.`);
    }
    const buf = await readFile(file);
    sourceCache.set(id, { buf, hash: shortHash(buf) });
  }

  const nextSlots: Record<string, PhotoManifestEntry> = {};
  let built = 0;
  let reused = 0;

  const toBuild: PhotoSlot[] = [];
  for (const slot of slots) {
    const key = photoSlotKey(slot.id, slot.width, slot.height);
    const srcHash = sourceCache.get(slot.id)!.hash;
    const prev = previous?.slots[key];
    if (prev && prev.srcHash === srcHash && entryFilesExist(prev)) {
      nextSlots[key] = prev;
      reused++;
    } else {
      toBuild.push(slot);
    }
  }

  const concurrency = Math.max(2, Math.min(8, cpus().length));
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, toBuild.length) }, async () => {
    while (cursor < toBuild.length) {
      const slot = toBuild[cursor++]!;
      const key = photoSlotKey(slot.id, slot.width, slot.height);
      const { buf, hash } = sourceCache.get(slot.id)!;
      const w2 = slot.width;
      const h2 = slot.height;
      const w1 = Math.max(1, Math.round(w2 / 2));
      const h1 = Math.max(1, Math.round(h2 / 2));

      const [one, two] = await Promise.all([
        encodeAndWrite(buf, slot.id, w1, h1, 1),
        encodeAndWrite(buf, slot.id, w2, h2, 2),
      ]);
      nextSlots[key] = {
        srcHash: hash,
        w1, h1, w2, h2,
        avif1: one.avif, avif2: two.avif,
        webp1: one.webp, webp2: two.webp,
        jpg1: one.jpg, jpg2: two.jpg,
      };
      built++;
    }
  }));

  const sortedSlots = Object.fromEntries(Object.entries(nextSlots).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(manifestPath, JSON.stringify({ version: ENCODER_VERSION, slots: sortedSlots }, null, 2));

  // Compact client maps bundled into catalog.js (the photos its scripts change to) and preview.js (playground iframe only).
  const catalogKeys = [...carouselPlaces.map(({ id }) => picsum(id)), ...TRACKS.map(({ cover }) => cover)].map(url => url.split('/id/')[1]!);
  // Without its entry, a photo changed to would stay the one before.
  const absent = catalogKeys.filter(key => !sortedSlots[key]);
  if (absent.length) throw new Error(`No photo built for ${absent.join(', ')}`);
  const catalogMap = Object.fromEntries(catalogKeys
    .map(key => {
      const { srcHash: _, ...rest } = sortedSlots[key]!;
      return [key, rest];
    }));
  await writeFile(resolve(root, 'dist/photo-catalog-map.json'), JSON.stringify(catalogMap));

  const previewMap = Object.fromEntries(Object.entries(sortedSlots).map(([key, entry]) => [key, entry.avif2]));
  await writeFile(resolve(root, 'dist/photo-preview-map.json'), JSON.stringify(previewMap));

  const elapsed = ((performance.now() - started) / 1000).toFixed(2);
  console.log(`Photos: ${slots.length} slots (${built} encoded, ${reused} cached) in ${elapsed}s.`);
}

await main();
