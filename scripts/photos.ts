// Fetch every photo and album cover used by the site once. A Lorem Picsum photo comes at twice the largest width
// and height any slot needs (a dense screen's), into assets/photos/<id>.jpg. A cover comes
// at the largest size Radiooooo serves. The site never fetches from either at build or run time: scripts/build-photos.ts encodes from these
// committed sources into dist/photos/.
//
// Run: bun run photos          (downloads the photos missing, or smaller than a slot that uses them)
//      bun run photos --force  (re-downloads all photos)
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { byId, collectPhotoSlots, photoSourceSizes } from '../src/server/photo-inventory';

const root = resolve(import.meta.dir, '..');
const outDir = resolve(root, 'assets/photos');
const force = process.argv.includes('--force');

const slots = collectPhotoSlots();
const sources = photoSourceSizes(slots);
await mkdir(outDir, { recursive: true });

const entries = [...sources.entries()].sort((a, b) => byId(a[0], b[0]));
/** A photo first used small, then larger elsewhere, would be drawn stretched. */
const tooSmall = async (id: number | string, need: { width: number; height: number }) => {
  const { width = 0, height = 0 } = await sharp(resolve(outDir, `${id}.jpg`)).metadata();
  return width < need.width || height < need.height;
};
const wanted = await Promise.all(entries.map(async ([id, need]) => force || !existsSync(resolve(outDir, `${id}.jpg`)) || await tooSmall(id, need)));
const pending = entries.filter((_, index) => wanted[index]);

console.log(`Photos: ${sources.size} unique ids across ${slots.length} slots (${pending.length} to fetch).`);

const CONCURRENCY = 8;
let fetched = 0;
let failed = 0;

async function fetchOne(id: number | string, { width, height, url: cover }: { width: number; height: number; url?: string }): Promise<void> {
  const scale = Math.min(2, 1600 / Math.max(width, height));
  const url = cover ?? `https://picsum.photos/id/${id}/${Math.round(width * Math.max(1, scale))}/${Math.round(height * Math.max(1, scale))}.jpg`;
  const dest = resolve(outDir, `${id}.jpg`);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, { redirect: 'follow' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.startsWith('image/')) throw new Error(`unexpected content-type ${contentType}`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.byteLength < 100) throw new Error(`empty body (${bytes.byteLength} bytes)`);
      await writeFile(dest, bytes);
      fetched++;
      return;
    } catch (error) {
      if (attempt === 3) {
        failed++;
        console.error(`Failed id ${id} (${url}): ${error instanceof Error ? error.message : String(error)}`);
      } else {
        await Bun.sleep(500 * attempt);
      }
    }
  }
}

let cursor = 0;
const workers = Array.from({ length: Math.min(CONCURRENCY, pending.length) }, async () => {
  while (cursor < pending.length) {
    await fetchOne(...pending[cursor++]!);
  }
});
await Promise.all(workers);

if (failed > 0) {
  console.error(`Failed to fetch ${failed} photo(s).`);
  process.exit(1);
}
console.log(`Fetched ${fetched} photo(s) into assets/photos/.`);
