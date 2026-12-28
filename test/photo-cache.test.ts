// The build takes over a photo that is already encoded (scripts/build-photos.ts), from its own dist folder or from the
// live site's, which a deploy names: only one this encoder made, and only files that hold what their names say.
import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodedPhotos, takeOver, type PhotoManifestEntry } from '../scripts/build-photos';

const SLOT = { id: 29, width: 600, height: 338 } as Parameters<typeof takeOver>[0];
const KINDS = ['avif1', 'avif2', 'webp1', 'webp2', 'jpg1', 'jpg2'] as const;
/** A build with the slot's six files, and an empty folder to take them to. */
function build() {
  const dir = mkdtempSync(join(tmpdir(), 'md3-photos-')), photos = join(dir, 'dist/photos'), to = join(dir, 'next');
  mkdirSync(photos, { recursive: true });
  mkdirSync(to);
  const entry = { srcHash: 'source', w1: 300, h1: 169, w2: 600, h2: 338 } as PhotoManifestEntry;
  for (const kind of KINDS) {
    const bytes = `the ${kind} file`, size = kind.endsWith('1') ? '300x169' : '600x338';
    const name = `29-${size}.${createHash('sha256').update(bytes).digest('hex').slice(0, 10)}.${kind.slice(0, -1)}`;
    writeFileSync(join(photos, name), bytes);
    entry[kind] = `/dist/photos/${name}`;
  }
  return { dist: join(dir, 'dist'), photos, to, entry, file: (kind: typeof KINDS[number]) => join(photos, entry[kind].split('/').at(-1)!) };
}

describe('photos already encoded', () => {
  test('all six files are taken over, as new files of this build', async () => {
    const { photos, to, entry, file } = build();
    chmodSync(file('avif1'), 0o600);
    expect(await takeOver(SLOT, 'source', entry, photos, to)).toEqual(entry);
    expect(readdirSync(to).sort()).toEqual(readdirSync(photos).sort());
    for (const name of readdirSync(photos)) expect(readFileSync(join(to, name), 'utf8')).toBe(readFileSync(join(photos, name), 'utf8'));
    // Their modes are a new file's, not the other build's.
    expect(new Set(readdirSync(to).map(name => statSync(join(to, name)).mode)).size).toBe(1);
    // In place too, where there is nothing to write.
    expect(await takeOver(SLOT, 'source', entry, photos, photos)).toEqual(entry);
  });

  test('a file cut short, empty or missing has its photo encoded again, and nothing is written', async () => {
    for (const spoil of ['the', '', null]) {
      const { photos, to, entry, file } = build();
      if (spoil === null) entry.jpg2 = '/dist/photos/29-600x338.0123456789.jpg'; else writeFileSync(file('jpg2'), spoil);
      expect(await takeOver(SLOT, 'source', entry, photos, to)).toBeNull();
      expect(await takeOver(SLOT, 'source', entry, photos, photos)).toBeNull();
      expect(readdirSync(to)).toEqual([]);
    }
  });

  test('an entry must be the slot\'s own: its source, sizes, formats and addresses', async () => {
    const { photos, to, entry } = build();
    const refused: unknown[] = [undefined, null, 'text', {}, { srcHash: 'source' }, { ...entry, srcHash: 'another' },
      { ...entry, avif1: entry.jpg1 }, { ...entry, avif1: entry.avif2 }, { ...entry, avif2: entry.avif2.replace('/dist/photos/', '/outside/') },
      { ...entry, webp1: entry.webp1.replace('/photos/', '/photos/../photos/') }, { ...entry, jpg1: 7 }];
    for (const found of refused) expect(await takeOver(SLOT, 'source', found, photos, to)).toBeNull();
    for (const slot of [{ ...SLOT, id: 30 }, { ...SLOT, width: 602 }, { ...SLOT, height: 300 }]) expect(await takeOver(slot, 'source', entry, photos, to)).toBeNull();
    expect(readdirSync(to)).toEqual([]);
    // Anything else the other manifest says stays behind.
    expect(await takeOver(SLOT, 'source', { ...entry, w1: 5, more: 'x' }, photos, to)).toEqual(entry);
  });

  test('a build by another encoder, a manifest that is not whole or no build at all gives none', async () => {
    const { dist, entry } = build(), file = join(dist, 'photo-manifest.json'), manifest = JSON.stringify({ version: 'this one', slots: { '29/600/338': entry } });
    expect(await encodedPhotos(dist, 'this one')).toEqual({});
    writeFileSync(file, manifest);
    expect(await encodedPhotos(dist, 'this one')).toEqual({ '29/600/338': entry });
    expect(await encodedPhotos(dist, 'another')).toEqual({});
    for (const text of [manifest.slice(0, 40), 'null', '{"version":"this one"}', '{"version":"this one","slots":null}', '{"version":"this one","slots":"none"}']) {
      writeFileSync(file, text);
      expect(await encodedPhotos(dist, 'this one')).toEqual({});
    }
  });
});
