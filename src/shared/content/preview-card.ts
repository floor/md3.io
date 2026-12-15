import type { PreviewCardConfig } from 'material-addons/components/preview-card';
import { choose, section, string, text, type ComponentDefinition } from './types';

const source = 'https://github.com/floor/material-addons/blob/main/test/browser/preview-card.html';
export const previewCardComponent: ComponentDefinition<Omit<PreviewCardConfig, 'trigger'>> = {
  group: 'Add-ons',
  name: 'Link preview cards',
  factory: 'createPreviewCard',
  variable: 'previewCard',
  description: 'Show a short description when someone hovers over or focuses a link.',
  summary: 'Give readers enough context to decide whether to follow a link.',
  styles: [],
  controls: section('Content', [
    text('linkText', 'Link text', 'Installation'),
    { ...choose('destination', 'Destination', ['installation', 'theming'], 'installation'), labels: { installation: 'Get started', theming: 'Theming' } },
    text('title', 'Preview title', 'Install material'),
    text('description', 'Preview description', 'Install the package and import its styles.'),
  ]),
  scenarios: [
    { id: 'installation-guide', name: 'Installation guide', description: 'Preview an installation link in a getting-started guide.', options: {}, source },
    { id: 'theme-guide', name: 'Theme guide', description: 'Explain what a theme guide covers before a reader leaves the page.', options: { linkText: 'Theming', destination: 'theming', title: 'Theme the library', description: 'Choose colours and type for the components in your app.' }, source },
  ],
  config: state => ({
    title: string(state, 'title').trim(),
    description: string(state, 'description').trim() || 'Read more about this link.',
  }),
};

export function previewCardLink(state: Parameters<typeof previewCardComponent.config>[0]) {
  const text = string(state, 'linkText').trim() || 'Installation';
  return { text, href: state.destination === 'theming' ? '/styles/theming/' : '/get-started/' };
}
