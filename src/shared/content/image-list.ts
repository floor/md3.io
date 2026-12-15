import type { ImageListConfig, ImageListItem } from 'material-addons/components/image-list';
import { carouselPhoto, carouselPhotoUrl } from '../carousel-photos';
import { bool, choose, pick, section, string, text, toggle, type ComponentDefinition } from './types';

const collections = ['harbour', 'botanical'] as const;

const photoSets: Record<typeof collections[number], readonly [id: number, caption: string][]> = {
  harbour: [
    [1015, 'Fjord crossing'],
    [1016, 'Canyon ridge'],
    [1018, 'Highland pass'],
    [1036, 'Winter ridge'],
  ],
  botanical: [
    [958, 'Greenhouse ferns'],
    [530, 'Sunlit foliage'],
    [106, 'Spring blossoms'],
    [803, 'Forest canopy'],
  ],
};

export function imageListItems(set: typeof collections[number], captions: boolean, linked: boolean): ImageListItem[] {
  return photoSets[set].map(([id, caption]) => {
    const photo = carouselPhoto(id);
    return {
      id: `photo-${id}`,
      src: carouselPhotoUrl('multi-browse', id),
      alt: `${photo.title}, ${photo.location}`,
      ...(captions ? { caption } : {}),
      ...(linked ? { href: `#photo-${id}` } : {}),
    };
  });
}

export const imageListComponent: ComponentDefinition<ImageListConfig> = {
  group: 'Add-ons',
  name: 'Image list',
  factory: 'createImageList',
  variable: 'gallery',
  description: 'Display a responsive gallery of images with optional captions and links.',
  summary: 'Show a labelled image gallery in a responsive grid.',
  styles: [],
  previewLayout: 'fill',
  controls: [
    ...section('Content', [
      choose('set', 'Collection', collections, 'harbour', 'select'),
      text('title', 'Title', 'Walk photos'),
      text('summary', 'Summary', 'Pictures from the harbour walk'),
    ]),
    ...section('Appearance', [
      toggle('captions', 'Show captions', true),
      toggle('linked', 'Linked items', true),
    ]),
  ],
  scenarios: [
    {
      id: 'walk-photos',
      name: 'Walk photos',
      description: 'Browse coastal and mountain photographs with captions and links.',
      options: { set: 'harbour', title: 'Walk photos', summary: 'Pictures from the harbour walk', captions: true, linked: true },
      source: 'https://github.com/floor/material-addons/tree/main#image-list',
    },
    {
      id: 'botanical-gallery',
      name: 'Botanical gallery',
      description: 'Present a grid of plant photographs with captions and no links.',
      options: { set: 'botanical', title: 'Botanical garden', summary: 'Seasonal highlights', captions: true, linked: false },
      source: 'https://github.com/floor/material-addons/tree/main#image-list',
    },
  ],
  config: (state): ImageListConfig => {
    const set = pick(state, 'set', collections, 'harbour');
    const title = string(state, 'title');
    const summary = string(state, 'summary');
    return {
      data: { items: imageListItems(set, bool(state, 'captions'), bool(state, 'linked')) },
      options: {
        ...(title ? { title } : {}),
        ...(summary ? { summary } : {}),
        ariaLabel: title || 'Image list',
      },
    };
  },
};
