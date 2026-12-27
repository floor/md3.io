// Rewrite rendered preview photos from https://picsum.photos/id/<id>/<w>/<h> to
// local content-hashed AVIF/WebP/JPEG variants built by scripts/build-photos.ts.
// Copyable code blocks (<pre>, <script>, <style>) are left untouched so copied
// snippets keep working picsum.photos URLs anywhere.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PhotoManifest, PhotoManifestEntry } from '../../scripts/build-photos';

const root = resolve(import.meta.dir, '../..');
const manifestPath = resolve(root, 'dist/photo-manifest.json');

let cachedManifest: PhotoManifest | null | undefined;

export function loadPhotoManifest(): PhotoManifest | null {
  if (cachedManifest !== undefined) return cachedManifest;
  if (!existsSync(manifestPath)) return cachedManifest = null;
  try {
    return cachedManifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as PhotoManifest;
  } catch {
    return cachedManifest = null;
  }
}

const SKIP_BLOCKS = /(<pre\b[\s\S]*?<\/pre>|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/gi;
const PICSUM_EXACT = /^https:\/\/picsum\.photos\/id\/(\d+)\/(\d+)\/(\d+)$/;
const PICSUM_INLINE = /https:\/\/picsum\.photos\/id\/(\d+)\/(\d+)\/(\d+)/g;

function lookup(manifest: PhotoManifest, url: string): PhotoManifestEntry | null {
  const match = PICSUM_EXACT.exec(url);
  if (!match) return null;
  return manifest.slots[`${match[1]}/${match[2]}/${match[3]}`] ?? null;
}

/**
 * Rewrites rendered preview photos in HTML to local content-hashed assets:
 * - `<img>` becomes `<picture>` with AVIF + WebP + JPEG 1x/2x sources, explicit
 *   `width`/`height`, `decoding="async"`, `fetchpriority="high"` on the first photo
 *   (LCP candidate, no `loading="lazy"`), and `loading="lazy"` on subsequent photos.
 * - `<m-carousel-item image="...">` and `<m-list-item leading-image="...">` point at the
 *   local 2x AVIF (these material elements only accept a single URL attribute).
 * - An `<img>` a component drew itself, in its declarative shadow root, stays the plain
 *   `<img>` it is, with that same AVIF. The component's script draws the photo again: a
 *   `<picture>` around the first one moves it, and another format downloads it twice.
 * - `<pre>`, `<script>`, and `<style>` blocks are skipped so copyable code keeps picsum URLs.
 */
export function rewriteLocalPhotos(html: string, manifest = loadPhotoManifest()): string {
  if (!manifest || !html.includes('picsum.photos/id/')) return html;

  let lcpAssigned = false;
  let carouselCount = 0;
  // The open templates, outermost first: whether each is a component's shadow root.
  const templates: boolean[] = [];

  const rewriteSegment = (segment: string): string => {
    if (!segment.includes('picsum.photos/id/') && !segment.includes('template')) return segment;

    // 1. Track <m-carousel> boundaries so below-the-fold carousels don't eagerly load slide 0.
    //    Rewrites <img ...>, <m-carousel ...>, <m-carousel-item ...>, and <m-list-item ...> in document order.
    return segment.replace(
      /<(img|m-carousel-item|m-carousel|m-list-item|m-search|\/?template)\b([^>]*?)(\s*\/?)>/gi,
      (full, rawTag: string, rawAttrs: string, selfClose: string) => {
        const tag = rawTag.toLowerCase();
        if (tag === 'template') {
          templates.push(/\bshadowrootmode=/i.test(rawAttrs));
          return full;
        }
        if (tag === '/template') {
          templates.pop();
          return full;
        }
        if (tag === 'm-carousel') {
          carouselCount++;
          return full;
        }

        if (tag === 'm-carousel-item') {
          const imgAttr = /\b(src|image)="([^"]+)"/i.exec(rawAttrs);
          if (!imgAttr) return full;
          const entry = lookup(manifest, imgAttr[2]!);
          if (!entry) return full;
          let attrs = rawAttrs.replace(/\b(src|image)="[^"]+"/i, `${imgAttr[1]}="${entry.avif2}"`);
          // The first carousel keeps default loading (slide 0 eager, slides 1+ lazy);
          // subsequent carousels below the fold default every slide to lazy.
          if (carouselCount > 1 && !/\bloading=/i.test(attrs)) {
            attrs += ' loading="lazy"';
          }
          if (!lcpAssigned) lcpAssigned = true;
          return `<${rawTag}${attrs}${selfClose}>`;
        }

        if (tag === 'm-list-item' || tag === 'm-search') {
          let changed = false;
          let attrs = rawAttrs.replace(/\bleading-image="([^"]+)"/i, (m, url: string) => {
            const entry = lookup(manifest, url);
            if (!entry) return m;
            changed = true;
            return `leading-image="${entry.avif2}"`;
          });
          if (attrs.includes('picsum.photos/id/')) {
            attrs = attrs.replace(PICSUM_INLINE, (m, id: string, w: string, h: string) => {
              const entry = manifest.slots[`${id}/${w}/${h}`];
              if (!entry) return m;
              changed = true;
              return entry.avif2;
            });
          }
          return changed ? `<${rawTag}${attrs}${selfClose}>` : full;
        }

        // <img>
        const srcAttr = /\bsrc="([^"]+)"/i.exec(rawAttrs);
        if (!srcAttr) return full;
        const entry = lookup(manifest, srcAttr[1]!);
        if (!entry) return full;

        // Move slot="..." (e.g. slot="media" on m-card) onto <picture>.
        let slotAttr = '';
        let attrs = rawAttrs.replace(/\s*\bslot="([^"]+)"/i, (_, slot: string) => {
          slotAttr = ` slot="${slot}"`;
          return '';
        });

        // Strip attributes we are about to set cleanly.
        attrs = attrs
          .replace(/\s*\bsrc="[^"]+"/i, '')
          .replace(/\s*\bsrcset="[^"]+"/i, '')
          .replace(/\s*\bloading="[^"]+"/i, '')
          .replace(/\s*\bdecoding="[^"]+"/i, '')
          .replace(/\s*\bfetchpriority="[^"]+"/i, '');

        if (!/\bwidth=/i.test(attrs)) attrs += ` width="${entry.w1}"`;
        if (!/\bheight=/i.test(attrs)) attrs += ` height="${entry.h1}"`;

        const priority = !lcpAssigned
          ? ' decoding="async" fetchpriority="high"'
          : ' loading="lazy" decoding="async"';
        lcpAssigned = true;

        if (templates.at(-1)) return `<img${attrs} src="${entry.avif2}"${priority}>`;

        return `<picture${slotAttr}>`
          + `<source type="image/avif" srcset="${entry.avif1} 1x, ${entry.avif2} 2x">`
          + `<source type="image/webp" srcset="${entry.webp1} 1x, ${entry.webp2} 2x">`
          + `<img${attrs} src="${entry.jpg1}" srcset="${entry.jpg1} 1x, ${entry.jpg2} 2x"${priority}>`
          + `</picture>`;
      },
    );
  };

  return html.split(SKIP_BLOCKS).map((part, index) => (index % 2 === 1 ? part : rewriteSegment(part))).join('');
}
