// The build takes over a photo that is already encoded (scripts/build-photos.ts), from its own dist folder or from the
// live site's, which a deploy names: only one this encoder made, and only files that hold what their names say.
import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodedPhotos, takeOver, type PhotoManifestEntry } from '../scripts/build-photos';

const KINDS = ['avif1', 'avif2', 'webp1', 'webp2', 'jpg1', 'jpg2'] as const;
/** A build with one photo of six files, and an empty folder to take it to. */
function build() {
  const dir = mkdtempSync(join(tmpdir(), 'md3-photos-')), photos = join(dir, 'dist/photos'), to = join(dir, 'next');
  mkdirSync(photos, { recursive: true });
  mkdirSync(to);
  const entry = { srcHash: 'source', w1: 1, h1: 1, w2: 2, h2: 2 } as PhotoManifestEntry;
  for (const kind of KINDS) {
    const bytes = `the ${kind} file`, name = `29-${kind.at(-1)}x1.${createHash('sha256').update(bytes).digest('hex').slice(0, 10)}.${kind.slice(0, -1)}`;
    writeFileSync(join(photos, name), bytes);
    entry[kind] = `/dist/photos/${name}`;
  }
  return { dist: join(dir, 'dist'), photos, to, entry };
}

describe('photos already encoded', () => {
  test('all six files are taken over as they are', async () => {
    const { photos, to, entry } = build();
    expect(await takeOver(entry, photos, to)).toBe(true);
    expect(readdirSync(to).sort()).toEqual(readdirSync(photos).sort());
    for (const name of readdirSync(photos)) expect(readFileSync(join(to, name), 'utf8')).toBe(readFileSync(join(photos, name), 'utf8'));
    // In place too, where there is nothing to copy.
    expect(await takeOver(entry, photos, photos)).toBe(true);
  });

  test('a file cut short, changed or missing has its photo encoded again, and nothing is copied', async () => {
    for (const spoil of [(file: string) => writeFileSync(file, 'the'), (file: string) => writeFileSync(file, ''), null]) {
      const { photos, to, entry } = build();
      if (spoil) spoil(join(photos, entry.jpg2.split('/').at(-1)!));
      else entry.jpg2 = '/dist/photos/29-2x1.0123456789.jpg';
      expect(await takeOver(entry, photos, to)).toBe(false);
      expect(await takeOver(entry, photos, photos)).toBe(false);
      expect(readdirSync(to)).toEqual([]);
    }
  });

  test('a build by another encoder, a manifest cut short or no build at all gives none', async () => {
    const { dist, entry } = build(), file = join(dist, 'photo-manifest.json'), manifest = JSON.stringify({ version: 'this one', slots: { '29/2/1': entry } });
    expect(await encodedPhotos(dist, 'this one')).toEqual({});
    writeFileSync(file, manifest);
    expect(await encodedPhotos(dist, 'this one')).toEqual({ '29/2/1': entry });
    expect(await encodedPhotos(dist, 'another')).toEqual({});
    writeFileSync(file, manifest.slice(0, 40));
    expect(await encodedPhotos(dist, 'this one')).toEqual({});
  });
});
