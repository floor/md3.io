import type { ScrimConfig } from 'material-addons/components/scrim';
import { bool, choose, pick, section, toggle, type ComponentDefinition, type ComponentState } from './types';

export const scrimOpacities = ['0.24', '0.32', '0.48'] as const;

export const scrimComponent: ComponentDefinition<ScrimConfig> = {
  group: 'Add-ons',
  name: 'Scrim',
  factory: 'createScrim',
  variable: 'scrim',
  description: 'Dim a positioned region of the page with a decorative Material overlay.',
  summary: 'Cover a positioned container with a decorative Material scrim overlay.',
  styles: ['button', 'card'],
  controls: [
    ...section('Appearance', [
      toggle('visible', 'Visible', true),
      choose('opacity', 'Opacity', scrimOpacities, '0.32'),
    ]),
  ],
  scenarios: [
    {
      id: 'dimmed-preview',
      name: 'Dimmed preview',
      description: 'Dim a workshop preview card with the default 32% Material scrim.',
      options: { visible: true, opacity: '0.32' },
      source: 'https://github.com/floor/material-addons/blob/main/src/components/scrim/README.md',
    },
    {
      id: 'subtle-backdrop',
      name: 'Subtle backdrop',
      description: 'Start uncovered and toggle a lighter 24% scrim over the region.',
      options: { visible: false, opacity: '0.24' },
      source: 'https://github.com/floor/material-addons/blob/main/src/components/scrim/README.md',
    },
  ],
  config: (state): ScrimConfig => ({
    visible: bool(state, 'visible'),
  }),
};

export const scrimOpacity = (state: ComponentState): typeof scrimOpacities[number] =>
  pick(state, 'opacity', scrimOpacities, '0.32');
