// The badge's playground content: its registry entry, moved from
// src/shared/components.ts.
import type { BadgeConfig } from 'material/components/badge';
import { type ComponentState, type Scenario, bool, choose, section, string, text, toggle } from './types';

const badgeScenarios: readonly Scenario[] = [
  {
    id: 'packed-inbox', name: 'Packed inbox', source: 'https://m3.material.io/components/badges/guidelines',
    description: 'The Inbox destination caps its unread mail count at 999+.',
    options: { scene: 'mail', variant: 'large', label: '1250', max: '999' },
  },
  {
    id: 'ten-unread', name: 'Ten unread', source: 'https://m3.material.io/components/badges/guidelines',
    description: 'A badge at the end of a conversation row shows ten unread messages.',
    options: { scene: 'chat', variant: 'large', label: '10' },
  },
  {
    id: 'new-mail', name: 'New notification', source: 'https://m3.material.io/components/badges/guidelines',
    description: 'A dot on the app bar’s bell signals a new notification.',
    options: { scene: 'notifications', variant: 'small', label: 'New notification' },
  },
];

export const badgeComponent = {
  group: 'Communication', name: 'Badges', factory: 'createBadge', variable: 'badge',
  description: 'Draw attention to something new. Try dots, counts, and labels attached to an action.',
  summary: 'A small signal for updates and counts.', styles: ['icon-button', 'badge'],
  previewStyles: ['list', 'navigation-bar', 'top-app-bar'],
  scenarios: badgeScenarios,
  controls: [
    ...section('Appearance', [choose('variant', 'Variant', ['small', 'large'], 'large'), choose('color', 'Color', ['error', 'primary', 'secondary', 'tertiary', 'success', 'warning', 'info'], 'error', 'select'), { ...choose('position', 'Position', ['top-right', 'top-left', 'bottom-right', 'bottom-left'], 'top-right', 'select'), enabledWhen: 'badgeHasTarget' }]),
    ...section('Content', [
      { ...choose('scene', 'Scene', ['default', 'mail', 'chat', 'notifications'], 'default', 'select'), labels: { default: 'Inbox icon', mail: 'Mail', chat: 'Chats', notifications: 'App bar' } },
      { ...text('label', 'Label', '8'), enabledWhen: 'hasLabel' },
      { ...choose('max', 'Maximum count', ['9', '99', '999'], '99'), enabledWhen: 'hasLabel' },
    ]),
    ...section('Behavior', [toggle('visible', 'Visible', true)]),
  ],
  config: (state: ComponentState): BadgeConfig => ({ variant: string(state, 'variant'), color: string(state, 'color'), position: string(state, 'position'), label: string(state, 'label'), max: Number(state.max), visible: bool(state, 'visible') }),
};
