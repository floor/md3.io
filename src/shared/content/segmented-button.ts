// The segmented button's playground content: its scenarios and its registry entry.
// material marks it deprecated in 3.17 (the connected button group replaces it); it is an
// opt-in entry, material/components/segmented-button, outside the `material` index.
import type { SegmentConfig, SegmentedButtonConfig } from 'material/components/segmented-button';
import { symbols } from '../icons';
import { type ComponentState, type Scenario, bool, choose, disabled, pick, section, toggle } from './types';

type Segment = { text: string; value: string; icon?: string };

/** Named sets of segments, from the examples on m3.material.io/components/segmented-buttons/guidelines (read 2026-12-03). */
const segmentSets: Record<string, { label: string; segments: Segment[]; selected: string[] }> = {
  views: { label: 'Calendar view', selected: ['week'], segments: [{ text: 'Day', value: 'day' }, { text: 'Week', value: 'week' }, { text: 'Month', value: 'month' }] },
  places: { label: 'Places', selected: ['restaurants'], segments: [{ text: 'Restaurants', value: 'restaurants' }, { text: 'Bars', value: 'bars' }] },
  sizes: { label: 'Beverage size', selected: ['medium'], segments: [{ text: 'Small', value: 'small' }, { text: 'Medium', value: 'medium' }, { text: 'Large', value: 'large' }] },
  price: { label: 'Price range', selected: ['2', '3'], segments: [{ text: '$', value: '1' }, { text: '$$', value: '2' }, { text: '$$$', value: '3' }, { text: '$$$$', value: '4' }] },
  media: {
    label: 'Library', selected: ['music'],
    segments: [{ text: 'Music', value: 'music', icon: 'musicNote' }, { text: 'Albums', value: 'albums', icon: 'album' }, { text: 'Podcasts', value: 'podcasts', icon: 'podcasts' }],
  },
};
const setNames = ['views', 'places', 'sizes', 'price', 'media'] as const;

/**
 * The segmented button's scenarios, from m3.material.io/components/segmented-buttons/guidelines
 * (read 2026-12-03): "A segmented button can help switch between viewing restaurant and bar
 * options", "A single select segmented button for choosing beverage size" and "A multi-select
 * segmented button for filtering restaurant search options". The size and price labels are ours:
 * the page shows three sizes and four price options without naming them.
 */
const source = 'https://m3.material.io/components/segmented-buttons/guidelines';
const segmentedButtonScenarios: readonly Scenario[] = [
  { id: 'places', name: 'Restaurants or bars', source, description: 'Someone looking for a place to eat switches the results between restaurants and bars.', options: { segments: 'places', selection: 'single' } },
  { id: 'beverage-size', name: 'Beverage size', source, description: 'Someone ordering a drink chooses one of three sizes.', options: { segments: 'sizes', selection: 'single' } },
  { id: 'price-filter', name: 'Price filter', source, description: 'Someone searching restaurants filters by any number of price ranges.', options: { segments: 'price', selection: 'multi' } },
];

export const segmentedButtonComponent = {
  group: 'Actions', name: 'Segmented buttons', factory: 'createSegmentedButton', variable: 'segmentedButton',
  description: 'Two to five options side by side: choose one, or several.',
  summary: 'Two to five options, one or several chosen.',
  styles: ['segmented-button'],
  // The named scenarios place the live control on a card.
  previewStyles: ['card', 'list'],
  scenarios: segmentedButtonScenarios,
  controls: [
    ...section('Appearance', [choose('selection', 'Selection', ['single', 'multi'], 'single'), choose('density', 'Density', ['default', 'comfortable', 'compact'], 'default')]),
    ...section('Content', [{ ...choose('segments', 'Segments', setNames, 'views', 'select'), labels: { views: 'Day, week, month', places: 'Restaurants, bars', sizes: 'Beverage sizes', price: 'Price ranges', media: 'Music, albums, podcasts' } }, toggle('icons', 'Icons (music set)')]),
    ...section('Behavior', [disabled]),
  ],
  config: (state: ComponentState): SegmentedButtonConfig => {
    const set = segmentSets[pick(state, 'segments', setNames, 'views')]!;
    const mode = pick(state, 'selection', ['single', 'multi'], 'single');
    const chosen = mode === 'multi' ? set.selected : set.selected.slice(0, 1);
    const segments: SegmentConfig[] = set.segments.map(segment => ({
      text: segment.text, value: segment.value,
      ...(bool(state, 'icons') && segment.icon ? { icon: symbols[segment.icon as keyof typeof symbols] } : {}),
      ...(chosen.includes(segment.value) ? { selected: true } : {}),
    }));
    const density = pick(state, 'density', ['default', 'comfortable', 'compact'], 'default');
    return {
      ...(mode === 'multi' ? { mode } : {}), ...(density === 'default' ? {} : { density }),
      ariaLabel: set.label, segments, ...(bool(state, 'disabled') ? { disabled: true } : {}),
    };
  },
};
