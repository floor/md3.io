import type { PageIndicatorConfig } from 'material-addons/components/page-indicator';
import { range, section, string, text, type ComponentDefinition } from './types';

const source = 'https://github.com/floor/material-addons/blob/main/src/components/page-indicator/README.md#page-indicator';
export const pageIndicatorComponent: ComponentDefinition<PageIndicatorConfig> = {
  group: 'Add-ons',
  name: 'Page indicator',
  factory: 'createPageIndicator',
  variable: 'pageIndicator',
  description: 'Show the current position in a paged view.',
  summary: 'Show position and page count in a gallery or document.',
  styles: [],
  controls: section('Content', [
    text('label', 'Accessible label', 'Gallery position'),
    { ...range('current', 'Current page', '2'), min: 1, max: 20 },
    { ...range('total', 'Total pages', '5'), min: 1, max: 20 },
  ]),
  scenarios: [
    { id: 'photo-gallery', name: 'Photo gallery', description: 'Show the second photo in a five-photo gallery.', options: {}, source },
    { id: 'document-reader', name: 'Document reader', description: 'Show the page number while reading a longer document.', options: { label: 'Document position', current: '8', total: '12' }, source },
  ],
  config: state => {
    const total = Number(state.total ?? 5);
    return { label: string(state, 'label').trim() || 'Page position', current: Math.min(Number(state.current ?? 2), total), total };
  },
};
