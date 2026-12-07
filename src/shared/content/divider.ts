// The divider's playground content: its registry entry, moved from
// src/shared/components.ts.
import type { DividerConfig } from 'material/components/divider';
import { type ComponentState, type Scenario, choose, pick, range, section, string } from './types';

// https://m3.material.io/components/divider/guidelines (read 6 December 2026).
// Full-width lines separate different groups or a card's content from its
// actions. Inset lines separate related content, including inbox messages.
// The inbox uses the equal 16dp insets from the guidance and measurements at
// https://m3.material.io/components/divider/specs (read 6 December 2026).
const dividerScenarios: readonly Scenario[] = [
  {
    id: 'settings-sections', name: 'Settings sections', source: 'https://m3.material.io/components/divider/guidelines',
    description: 'A full-width divider separates network settings from notifications.',
    options: { scene: 'settings', variant: 'full-width', insetStart: '0', insetEnd: '0' },
  },
  {
    id: 'inbox-messages', name: 'Inbox messages', source: 'https://m3.material.io/components/divider/guidelines',
    description: 'An inset divider separates two related messages in an inbox.',
    options: { scene: 'inbox', variant: 'middle-inset', insetStart: '16', insetEnd: '16' },
  },
  {
    id: 'card-actions', name: 'Card actions', source: 'https://m3.material.io/components/divider/guidelines',
    description: 'A full-width divider separates an event’s details from the reminder action.',
    options: { scene: 'card', variant: 'full-width', insetStart: '0', insetEnd: '0' },
  },
];

export const dividerComponent = {
  group: 'Containment', name: 'Divider', factory: 'createDivider', variable: 'divider',
  description: 'Separate related content. Explore orientation, insets, line weight, and color.',
  summary: 'A quiet boundary between sections.', styles: ['divider'],
  previewStyles: ['card', 'button'],
  previewOnly: ['.divider-scene-context'],
  scenarios: dividerScenarios,
  controls: [
    ...section('Appearance', [choose('variant', 'Variant', ['full-width', 'inset', 'middle-inset'], 'full-width', 'select'), choose('orientation', 'Orientation', ['horizontal', 'vertical'], 'horizontal'), { ...range('thickness', 'Thickness', '1'), min: 1, max: 8 }, choose('color', 'Color', ['outline-variant', 'outline', 'primary', 'secondary'], 'outline-variant', 'select')]),
    ...section('Content', [{ ...choose('scene', 'Scene', ['default', 'settings', 'inbox', 'card'], 'default', 'select'), labels: { default: 'Divider alone', settings: 'Settings', inbox: 'Inbox', card: 'Event card' } }]),
    ...section('Layout', [{ ...range('insetStart', 'Start inset', '16'), max: 64 }, { ...range('insetEnd', 'End inset', '16'), max: 64 }]),
  ],
  config: (state: ComponentState): DividerConfig => ({ variant: pick(state, 'variant', ['full-width', 'inset', 'middle-inset'], 'full-width'), orientation: pick(state, 'orientation', ['horizontal', 'vertical'], 'horizontal'), thickness: Number(state.thickness), insetStart: Number(state.insetStart), insetEnd: Number(state.insetEnd), color: `var(--mtrl-sys-color-${string(state, 'color')})` }),
};
