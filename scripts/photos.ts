// Fetch every Lorem Picsum photo used by the site once, at the largest width and
// height any slot needs, into assets/photos/<id>.jpg. The site never fetches from
// picsum.photos at build or run time: scripts/build-photos.ts encodes from these
// committed sources into dist/photos/.
//
// Run: bun run photos          (downloads missing photos only)
//      bun run photos --force  (re-downloads all photos)
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { collectPhotoSlots, photoSourceSizes } from '../src/server/photo-inventory';

const root = resolve(import.meta.dir, '..');
const outDir = resolve(root, 'assets/photos');
const force = process.argv.includes('--force');

const slots = collectPhotoSlots();
const sources = photoSourceSizes(slots);
await mkdir(outDir, { recursive: true });

const entries = [...sources.entries()].sort((a, b) => a[0] - b[0]);
const pending = entries.filter(([id]) => force || !existsSync(resolve(outDir, `${id}.jpg`)));

console.log(`Photos: ${sources.size} unique ids across ${slots.length} slots (${pending.length} to fetch).`);

const CONCURRENCY = 8;
let fetched = 0;
let failed = 0;

async function fetchOne(id: number, width: number, height: number): Promise<void> {
  const url = `https://picsum.photos/id/${id}/${width}/${height}.jpg`;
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
    const [id, { width, height }] = pending[cursor++]!;
    await fetchOne(id, width, height);
  }
});
await Promise.all(workers);

if (failed > 0) {
  console.error(`Failed to fetch ${failed} photo(s).`);
  process.exit(1);
}
console.log(`Fetched ${fetched} photo(s) into assets/photos/.`);
