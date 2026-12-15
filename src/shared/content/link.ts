import type { LinkConfig } from 'material-addons/components/link';
import { choose, pick, section, string, text, type ComponentDefinition } from './types';

const targets = ['default', '_blank'] as const;

export const linkComponent: ComponentDefinition<LinkConfig> = {
  group: 'Add-ons',
  name: 'Link',
  factory: 'createLink',
  variable: 'link',
  description: 'Create a native anchor with Material color, typography, and focus styling.',
  summary: 'Navigate to another page or section with a Material-styled native link.',
  styles: [],
  controls: [
    ...section('Content', [
      text('label', 'Label', 'View return policy'),
      text('href', 'Href', '#return-policy'),
    ]),
    ...section('Behavior', [
      choose('target', 'Target', targets, 'default'),
    ]),
  ],
  scenarios: [
    {
      id: 'return-policy',
      name: 'Return policy',
      description: 'Jump to the return policy section on the current page.',
      options: { label: 'View return policy', href: '#return-policy', target: 'default' },
      source: 'https://github.com/floor/material-addons/blob/main/src/components/link/README.md',
    },
    {
      id: 'external-guide',
      name: 'External guide',
      description: 'Open an external documentation page in a new tab with noopener.',
      options: { label: 'Material Design 3 guidelines', href: 'https://m3.material.io/', target: '_blank' },
      source: 'https://github.com/floor/material-addons/blob/main/src/components/link/README.md',
    },
  ],
  config: (state): LinkConfig => {
    const target = pick(state, 'target', targets, 'default');
    return {
      label: string(state, 'label').trim() || 'View return policy',
      href: string(state, 'href').trim() || '#return-policy',
      ...(target === '_blank' ? { target } : {}),
    };
  },
};
