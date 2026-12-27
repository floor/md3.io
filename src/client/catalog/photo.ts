// Local content-hashed photo helpers for client-rendered catalog figures.
import catalogPhotos, { type CatalogPhotoEntry } from './photo-catalog-map';

const PICSUM_URL = /^https:\/\/picsum\.photos\/id\/(\d+)\/(\d+)\/(\d+)$/;

export function catalogPhoto(url: string): CatalogPhotoEntry | null {
  const match = PICSUM_URL.exec(url);
  if (!match) return null;
  return catalogPhotos[`${match[1]}/${match[2]}/${match[3]}`] ?? null;
}

/** The local 2x AVIF for a component that takes one URL (e.g. createCarousel): the file the server draws there. */
export function localCatalogPhotoUrl(url: string): string {
  return catalogPhoto(url)?.avif2 ?? url;
}

/** Render a local `<picture>` with AVIF + WebP + JPEG 1x/2x sources for a catalog figure. */
export function localCatalogPicture(url: string, attrs: { width: number; height: number; alt: string; className?: string }): string {
  const entry = catalogPhoto(url);
  const cls = attrs.className ? ` class="${attrs.className}"` : '';
  const alt = attrs.alt.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
  if (!entry) return `<img src="${url}" width="${attrs.width}" height="${attrs.height}" alt="${alt}"${cls} loading="lazy" decoding="async">`;
  return `<picture>`
    + `<source type="image/avif" srcset="${entry.avif1} 1x, ${entry.avif2} 2x">`
    + `<source type="image/webp" srcset="${entry.webp1} 1x, ${entry.webp2} 2x">`
    + `<img src="${entry.jpg1}" srcset="${entry.jpg1} 1x, ${entry.jpg2} 2x" width="${attrs.width}" height="${attrs.height}" alt="${alt}"${cls} loading="lazy" decoding="async">`
    + `</picture>`;
}
