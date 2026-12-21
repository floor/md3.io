// The loading indicator's playground content: its registry entry, moved from
// src/shared/components.ts.
import type { LoadingIndicatorConfig } from 'material/components/loading-indicator';
import { type ComponentState, type Scenario, bool, choose, range, section, string, text, toggle } from './types';

/**
 * The loading indicator's scenarios, each rendered in a small real scene
 * built from material components (src/client/scenes/loading-indicator.ts).
 * Figures from https://m3.material.io/components/loading-indicator/guidelines,
 * read 9 October 2026 (content build 2026-09-23_06-10-05, page
 * eb6cf431-55ab-4d41-b3c5-cf4da1bae66f).
 *
 * Indeterminate stays on, the page default. Value stays at 50 because that
 * control is off while the indicator is indeterminate. The page says not to
 * turn a loading indicator into a progress indicator, and no figure prints a
 * percent.
 *
 * Getting ready is the contained indicator on a card, above "Getting your
 * device ready...", with Cancel. Size stays at 48. Loading photos is the bare
 * indicator where the gallery grid will appear: contained stays off and size
 * stays at 48, because those frames show the page default. Loading the page
 * is the morphing icon beside a title in the app bar. The tab does not print
 * a size. Size is 24, the minimum the size figure labels, because 48 is the
 * Photos indicator and not this one.
 */
const loadingIndicatorScenarios: readonly Scenario[] = [
  {
    id: 'getting-ready', name: 'Getting ready', source: 'https://m3.material.io/components/loading-indicator/guidelines',
    description: 'The device is still getting ready, so a contained indicator sits on a card, with Cancel.',
    options: { scene: 'getting-ready', contained: true, ariaLabel: 'Getting your device ready' },
  },
  {
    id: 'loading-photos', name: 'Loading photos', source: 'https://m3.material.io/components/loading-indicator/guidelines',
    description: 'Photos are still on the way, so the indicator waits in the gallery where the grid will appear.',
    options: { scene: 'loading-photos', ariaLabel: 'Loading photos' },
  },
  {
    id: 'loading-the-page', name: 'Loading the page', source: 'https://m3.material.io/components/loading-indicator/guidelines',
    description: 'A page is loading, so a small indicator sits by the title in the app bar.',
    options: { scene: 'loading-the-page', size: '24', ariaLabel: 'Loading page' },
  },
];

const sceneControl = {
  ...choose('scene', 'Scene', ['none', 'getting-ready', 'loading-photos', 'loading-the-page'], 'none', 'select'),
  labels: { none: 'Indicator only', 'getting-ready': 'Getting ready', 'loading-photos': 'Loading photos', 'loading-the-page': 'Loading the page' },
};

export const loadingIndicatorComponent = {
  group: 'Communication', name: 'Loading indicator', factory: 'createLoadingIndicator', variable: 'indicator',
  description: 'Give short waits a little expression. Explore the morphing shape with or without its container.',
  summary: 'An expressive shape for short waits.', styles: ['loading-indicator'],
  // The named scenarios wrap the indicator in a card, a button, or an app bar.
  previewStyles: ['card', 'button', 'icon-button', 'top-app-bar'],
  scenarios: loadingIndicatorScenarios,
  controls: [
    ...section('Appearance', [toggle('contained', 'Contained'), { ...range('size', 'Size', '48'), min: 24, max: 240, step: 8 }]),
    ...section('Content', [sceneControl, { ...range('value', 'Value', '50'), enabledWhen: 'determinate' }, text('ariaLabel', 'Accessible label', 'Loading your content')]),
    ...section('Behavior', [toggle('indeterminate', 'Indeterminate', true)]),
  ],
  config: (state: ComponentState): LoadingIndicatorConfig => ({ size: Number(state.size), contained: bool(state, 'contained'), value: state.indeterminate ? null : Number(state.value) / 100, ariaLabel: string(state, 'ariaLabel').trim() || 'Loading your content' }),
};
