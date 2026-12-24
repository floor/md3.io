// The M3 Design set (the owner, 2026-12-24: a third set, from the M3 Design patterns): bold flat compositions in the
// colour sets of Material Design 3's own headers, a kind and a colour for each section. A component's stage draws
// Focus, one calm shape, so the component stays the subject.
import type { HeaderSet } from '../header-sets';

const bold = (shape: string, palette: string) => ({ shape, colors: 'colorful', palette });

export const m3: HeaderSet = {
  id: 'm3',
  name: 'M3 Design',
  paths: {
    '/core/': bold('spine', 'blue'),
    '/styles/$': bold('collage', 'coral'),
    '/styles/themes/': bold('cluster', 'pink'),
    '/styles/typography/': bold('arrows', 'orange'),
    '/styles/shape/': bold('bloom', 'orange'),
    '/styles/patterns/': bold('pods', 'chartreuse'),
    '/styles/stylesheets/': bold('split', 'green'),
    '/styles/custom-properties/': bold('split', 'green'),
    '/styles/tailwind/': bold('split', 'green'),
    '/components/': bold('focus', 'violet'),
    '/addons/': bold('beads', 'green'),
    '/blog/': bold('stroke', 'coral'),
  },
  places: { home: bold('meet', 'violet'), stage: bold('focus', 'violet') },
  fallback: bold('flow', 'blue'),
};
