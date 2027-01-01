import { describe, expect, test } from 'bun:test';
import { handleRequest } from '../server';
import { IMMUTABLE_CACHE } from '../src/server/assets';
import { coverUrl, photoKeyOf } from '../src/shared/photo-urls';
import { loadPhotoManifest, rewriteLocalPhotos } from '../src/server/photos';

describe('local AVIF/WebP/JPEG photos', () => {
  test('rewrites preview <img> into <picture> with 1x/2x AVIF/WebP/JPEG, LCP priority, and lazy loading while leaving <pre> code untouched', () => {
    const manifest = loadPhotoManifest();
    expect(manifest).not.toBeNull();

    const sample = [
      '<m-card><img slot="media" src="https://picsum.photos/id/29/600/338" width="600" height="338" alt="Peaks"></m-card>',
      '<img src="https://picsum.photos/id/1036/720/360" alt="Valley">',
      '<pre class="playground__source"><code>&lt;img src=&quot;https://picsum.photos/id/29/600/338&quot;&gt;</code></pre>',
    ].join('\n');

    const rewritten = rewriteLocalPhotos(sample, manifest);

    // First photo: <picture slot="media">, AVIF + WebP + JPEG 1x/2x, fetchpriority="high", no loading="lazy".
    expect(rewritten).toContain('<picture slot="media">');
    expect(rewritten).toMatch(/<source type="image\/avif" srcset="\/dist\/photos\/29-300x169\.[a-f0-9]{10}\.avif 1x, \/dist\/photos\/29-600x338\.[a-f0-9]{10}\.avif 2x">/);
    expect(rewritten).toMatch(/<source type="image\/webp" srcset="\/dist\/photos\/29-300x169\.[a-f0-9]{10}\.webp 1x, \/dist\/photos\/29-600x338\.[a-f0-9]{10}\.webp 2x">/);
    expect(rewritten).toMatch(/<img[^>]+width="600"[^>]+height="338"[^>]+decoding="async" fetchpriority="high">/);
    expect(rewritten.split('</picture>')[0]).not.toContain('loading="lazy"');

    // Second photo: automatic 1x width/height, loading="lazy", decoding="async", no fetchpriority="high".
    const secondPicture = rewritten.split('</picture>')[1]!;
    expect(secondPicture).toContain('width="360" height="180"');
    expect(secondPicture).toContain('loading="lazy" decoding="async"');
    expect(secondPicture).not.toContain('fetchpriority="high"');

    // Copyable code inside <pre> keeps the picsum.photos URL.
    expect(rewritten).toContain('<pre class="playground__source"><code>&lt;img src=&quot;https://picsum.photos/id/29/600/338&quot;&gt;</code></pre>');
  });

  test('a photo a component drew itself keeps its plain <img>, with the file its attribute names', () => {
    const url = 'https://picsum.photos/id/1015/112/112';
    const list = `<m-list><template shadowrootmode="open"><style>img { width: 56px }</style><div><img alt="" src="${url}"></div></template>`
      + `<m-list-item headline="Honeydew" leading-image="${url}"></m-list-item></m-list>`;
    const rewritten = rewriteLocalPhotos(`${list}<img alt="Lake" src="${url}"><template data-sends="photo"><img alt="Lake" src="${url}"></template>`);
    const [component, page] = rewritten.split('</m-list>');

    expect(component).not.toContain('<picture');
    const drawn = /<img[^>]* src="([^"]+)"/.exec(component!)![1]!;
    expect(drawn).toEndWith('.avif');
    expect(component).toContain(`leading-image="${drawn}"`);
    // Outside a component, and in a page's own template, the picture keeps its three formats.
    expect(page!.match(/<picture/g)).toHaveLength(2);
  });

  test('a photo a script changes is a plain <img>, or its first picture would stay', async () => {
    const html = await (await handleRequest(new Request('http://localhost/core/layout/scaffold/'))).text();
    const covers = [...html.matchAll(/<(?:source|picture)\b[^>]*>\s*(<img\b[^>]*data-player-cover[^>]*>)|(<img\b[^>]*data-player-cover[^>]*>)/g)];
    expect(covers.length).toBeGreaterThan(3);
    for (const [, wrapped, plain] of covers) {
      expect(wrapped).toBeUndefined();
      expect(plain).toMatch(/ src="\/dist\/photos\/[^"]+\.avif"/);
      expect(plain).not.toContain('srcset');
    }
  });

  test('an album cover is served by the site too, small in a row and large on a card', () => {
    const file = 'a469adfb-495e-4881-8405-a4572b924a7e', cover = (size: 'small' | 'large') => coverUrl(`GBR/1960/${file}.jpeg`, size);
    const [row, card] = rewriteLocalPhotos(`<m-list-item leading-image="${cover('small')}"></m-list-item>|<img src="${cover('large')}" alt="">`).split('|');
    expect(row).toMatch(new RegExp(`leading-image="/dist/photos/${file}-140x140\\.[a-f0-9]{10}\\.avif"`));
    expect(card).toContain(`/dist/photos/${file}-400x400.`);
    expect(row! + card!).not.toContain('radiooooo');
    expect(photoKeyOf(`${cover('large')}?v=2`)).toBeNull();
  });

  test('no server-drawn component wraps its photos, on any page that shows them', async () => {
    for (const path of ['/components/app-bar/', '/components/carousel/', '/components/list/', '/components/search/', '/components/side-sheet/']) {
      const html = await (await handleRequest(new Request(`http://localhost${path}`))).text();
      const open: boolean[] = [];
      let drawn = 0;
      for (const [tag] of html.matchAll(/<\/?template\b[^>]*>|<picture\b|<img\b/g)) {
        if (tag.startsWith('</')) open.pop();
        else if (tag.startsWith('<template')) open.push(tag.includes('shadowrootmode'));
        else if (open.at(-1)) { expect(`${path} ${tag}`).toBe(`${path} <img`); drawn++; }
      }
      expect(drawn).toBeGreaterThan(0);
    }
  });

  test('rendered component pages serve local photos in previews while keeping picsum.photos in copyable code', async () => {
    for (const path of ['/components/card/', '/components/carousel/', '/components/list/', '/components/bottom-sheet/']) {
      const res = await handleRequest(new Request(`http://localhost${path}`));
      expect(res.status).toBe(200);
      const html = await res.text();
      const withoutCode = html.replace(/<pre\b[\s\S]*?<\/pre>|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, '');

      expect(withoutCode).not.toMatch(/<img\b[^>]*picsum\.photos/i);
      expect(withoutCode).not.toMatch(/<m-carousel-item\b[^>]*picsum\.photos/i);
      expect(withoutCode).not.toMatch(/<m-list-item\b[^>]*picsum\.photos/i);
      expect(withoutCode).toContain('/dist/photos/');
    }

    // Copyable code on Card and Carousel (lazy-loaded via /api/playground-code/...) still keeps https://picsum.photos/... so copied snippets work anywhere.
    for (const path of ['/components/card/', '/components/carousel/']) {
      const html = await (await handleRequest(new Request(`http://localhost${path}`))).text();
      const codeUrls = [...html.matchAll(/data-code-url="([^"]+)"/g)].map(m => m[1]!);
      expect(codeUrls.length).toBeGreaterThan(0);
      const payloads = await Promise.all(codeUrls.map(async url => (await handleRequest(new Request(`http://localhost${url}`))).text()));
      expect(payloads.join('\n')).toContain('https://picsum.photos/id/');
    }
  });

  test('serves built /dist/photos/*.{avif,webp,jpg} with immutable cache and correct MIME types', async () => {
    const manifest = loadPhotoManifest()!;
    const entry = manifest.slots['29/600/338']!;
    expect(entry).toBeDefined();

    for (const [url, mime] of [
      [entry.avif1, 'image/avif'],
      [entry.webp2, 'image/webp'],
      [entry.jpg1, 'image/jpeg'],
    ] as const) {
      const res = await handleRequest(new Request(`http://localhost${url}`));
      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe(mime);
      expect(res.headers.get('Cache-Control')).toBe(IMMUTABLE_CACHE);
      expect((await res.arrayBuffer()).byteLength).toBeGreaterThan(100);
    }
  });

  test('credits and privacy pages reflect locally served Unsplash/Picsum photos', async () => {
    const credits = await (await handleRequest(new Request('http://localhost/credits/'))).text();
    expect(credits).toContain('Unsplash License');
    expect(credits).toContain('serves its own copies');

    const privacy = await (await handleRequest(new Request('http://localhost/privacy/'))).text();
    expect(privacy).toContain('example photos all come from md3.io itself');
    expect(privacy).not.toContain('load only the example photos from another site');
  });
});
