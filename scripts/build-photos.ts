// Build content-hashed 1x and 2x AVIF, WebP, and JPEG variants into dist/photos/
// from committed sources in assets/photos/, and write dist/photo-manifest.json.
// Never fetches from the network at build time.
// A photo already encoded is taken over, from this dist/ or from another build's (MD3_PHOTOS_FROM=<its dist folder>, which
// a deploy sets to the live site's: its release folder starts empty, and encoding every photo took 157 s). It must come
// from the same source file, by the same encoder and settings, and its files must hold what their names say.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { cpus } from 'node:os';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { carouselPlaces, picsum } from '../src/shared/carousel-places';
import { photoKeyOf } from '../src/shared/photo-urls';
import { collectPhotoSlots, photoSlotKey, type PhotoSlot } from '../src/server/photo-inventory';
import { TRACKS } from '../src/server/tooltip-screens';

const root = resolve(import.meta.dir, '..');
const sourceDir = resolve(root, 'assets/photos');
const outDir = resolve(root, 'dist/photos');
const manifestPath = resolve(root, 'dist/photo-manifest.json');

// Bump if encoder quality/effort settings change so photos already encoded are encoded again; a new encoder does it itself.
const ENCODER_VERSION = ['v2-avif45-webp66-jpg74-e3', ...(['vips', 'aom', 'webp', 'mozjpeg'] as const).map(name => `${name}-${sharp.versions[name]}`)].join(' ');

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
  id: number | string,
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
    await writeFile(resolve(outDir, filename), buf);
    return `/dist/photos/${filename}`;
  };

  const [avif, webp, jpg] = await Promise.all([
    writeOne(avifBuf, 'avif'),
    writeOne(webpBuf, 'webp'),
    writeOne(jpgBuf, 'jpg'),
  ]);
  return { avif, webp, jpg };
}

/** The photos of a build's dist folder, if this encoder made them. */
export async function encodedPhotos(dist: string, version = ENCODER_VERSION): Promise<Record<string, unknown>> {
  try {
    const manifest = JSON.parse(await readFile(resolve(dist, 'photo-manifest.json'), 'utf8')) as Partial<PhotoManifest> | null;
    return manifest?.version === version && manifest.slots && typeof manifest.slots === 'object' ? manifest.slots : {};
  } catch {
    return {};
  }
}

/** A slot's two sizes: it is asked for at 2x. */
const sizesOf = ({ width, height }: PhotoSlot) => ({ w1: Math.max(1, Math.round(width / 2)), h1: Math.max(1, Math.round(height / 2)), w2: width, h2: height });

/** Takes a slot's six files over from a build's photos folder. That build's manifest gives only the hashes: the names are the
 *  slot's own, and what is written is what was checked. Null, and it is encoded again, if anything is not as it should be. */
export async function takeOver(slot: PhotoSlot, srcHash: string, found: unknown, from: string, to: string): Promise<PhotoManifestEntry | null> {
  const entry = found as Partial<PhotoManifestEntry> | null | undefined;
  if (entry?.srcHash !== srcHash) return null;
  const sizes = sizesOf(slot);
  try {
    const files = await Promise.all((['avif1', 'avif2', 'webp1', 'webp2', 'jpg1', 'jpg2'] as const).map(async kind => {
      const size = kind.endsWith('1') ? `${sizes.w1}x${sizes.h1}` : `${sizes.w2}x${sizes.h2}`, extension = kind.slice(0, -1);
      const hash = /\.([0-9a-f]{10})\.\w+$/.exec(entry[kind]!)![1]!, name = `${slot.id}-${size}.${hash}.${extension}`;
      if (entry[kind] !== `/dist/photos/${name}`) throw new Error(`not the slot's: ${entry[kind]}`);
      const bytes = await readFile(resolve(from, name));
      if (shortHash(bytes) !== hash) throw new Error(`not what it was: ${name}`);
      return { kind, name, bytes };
    }));
    if (from !== to) await Promise.all(files.map(({ name, bytes }) => writeFile(resolve(to, name), bytes)));
    return { srcHash, ...sizes, ...Object.fromEntries(files.map(({ kind, name }) => [kind, `/dist/photos/${name}`])) } as unknown as PhotoManifestEntry;
  } catch {
    return null;
  }
}

async function main() {
  const started = performance.now();
  await mkdir(outDir, { recursive: true });

  const slots = collectPhotoSlots();
  const builds = await Promise.all([resolve(root, 'dist'), ...(process.env.MD3_PHOTOS_FROM ? [resolve(process.env.MD3_PHOTOS_FROM)] : [])]
    .map(async dist => ({ photos: resolve(dist, 'photos'), slots: await encodedPhotos(dist) })));

  // Load each unique source JPEG once and hash it.
  const sourceCache = new Map<number | string, { buf: Buffer; hash: string }>();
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
  /** Runs `work` on every slot, a few at a time. */
  const each = (list: readonly PhotoSlot[], atOnce: number, work: (slot: PhotoSlot) => Promise<void>) => {
    let cursor = 0;
    return Promise.all(Array.from({ length: Math.min(atOnce, list.length) }, async () => { while (cursor < list.length) await work(list[cursor++]!); }));
  };
  await each(slots, 32, async slot => {
    const key = photoSlotKey(slot.id, slot.width, slot.height);
    const srcHash = sourceCache.get(slot.id)!.hash;
    let found: PhotoManifestEntry | null = null;
    for (const { photos, slots: encoded } of builds) if (found ??= await takeOver(slot, srcHash, encoded[key], photos, outDir)) break;
    if (found) {
      nextSlots[key] = found;
      reused++;
    } else {
      toBuild.push(slot);
    }
  });

  const concurrency = Math.max(2, Math.min(8, cpus().length));
  await each(toBuild, concurrency, async slot => {
    const key = photoSlotKey(slot.id, slot.width, slot.height);
    const { buf, hash } = sourceCache.get(slot.id)!;
    const { w1, h1, w2, h2 } = sizesOf(slot);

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
  });

  const sortedSlots = Object.fromEntries(Object.entries(nextSlots).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(manifestPath, JSON.stringify({ version: ENCODER_VERSION, slots: sortedSlots }, null, 2));

  // Compact client maps bundled into catalog.js (the photos its scripts change to) and preview.js (playground iframe only).
  const catalogKeys = [...carouselPlaces.map(({ id }) => picsum(id)), ...TRACKS.map(({ cover }) => cover)].map(url => photoKeyOf(url)!);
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

if (import.meta.main) await main();
