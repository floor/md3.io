// The Layers set: the flat layers of colour md3.io's headers drew first, with Swell for the Styles in place of the
// pebbles (the owner, 2026-12-24: they "are not nice"), and Stroke, an M3 Design kind, for the Blog.
import type { HeaderSet } from '../header-sets';

export const layers: HeaderSet = {
  id: 'layers',
  name: 'Layers',
  paths: { '/blog/$': { shape: 'stroke' }, '/styles/': { shape: 'swell' } },
  places: {
    home: { shape: 'petals' },
    feature: { shape: 'petals' },
    catalog: { shape: 'rings' },
    stage: { shape: 'rings' },
    post: { shape: 'stroke' },
  },
  fallback: { shape: 'dunes' },
};
