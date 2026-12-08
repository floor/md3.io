// Fallback empty map for typecheck and unit tests; scripts/build.ts redirects this
// module to dist/photo-catalog-map.json during Bun.build().
export interface CatalogPhotoEntry {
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

const map: Record<string, CatalogPhotoEntry> = {};
export default map;
