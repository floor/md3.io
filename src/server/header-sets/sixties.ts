// The Sixties set (the owner, 2026-12-23 and 24): a kind for each Styles section, Boxes for the Components and their
// pages, Mesh for the Core, Liquid for the Blog, all in pastels zoomed out to a third (Liquid, drawn once, stays at
// 1×). Home, Get started and the add-ons keep the Layers headers.
import type { HeaderSet } from '../header-sets';

export const sixties: HeaderSet = {
  id: 'sixties',
  name: 'Sixties',
  base: 'layers',
  look: { palette: 'pastel', scale: '0.33' },
  paths: {
    '/styles/$': { shape: 'loops' },
    '/styles/themes/': { shape: 'groove' },
    '/styles/typography/': { shape: 'brackets' },
    '/styles/shape/': { shape: 'clover' },
    '/styles/patterns/': { shape: 'hex' },
    '/styles/stylesheets/': { shape: 'strips' },
    '/styles/custom-properties/': { shape: 'strips' },
    '/styles/tailwind/': { shape: 'strips' },
    '/core/': { shape: 'mesh' },
    '/components/': { shape: 'boxes' },
    '/blog/': { shape: 'liquid' },
  },
};
