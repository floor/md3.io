import type { ScrollAreaConfig } from 'material-addons/components/scroll-area';
import { choose, pick, section, string, text, type ComponentDefinition, type ComponentState } from './types';

export const scrollAreaContents = ['schedule', 'notes'] as const;
export const scrollAreaHeights = ['120px', '180px', '240px'] as const;

export const scrollAreaItems: Record<typeof scrollAreaContents[number], readonly { title: string; detail: string }[]> = {
  schedule: [
    { title: '09:00 · Welcome', detail: 'Opening remarks and room overview' },
    { title: '09:30 · Design tokens', detail: 'Colour roles, shape scale, and density' },
    { title: '10:30 · Accessibility', detail: 'Keyboard focus, landmarks, and live regions' },
    { title: '11:30 · Motion and states', detail: 'Spring physics and interactive targets' },
    { title: '13:00 · Discussion', detail: 'Open Q&A with component maintainers' },
    { title: '14:15 · Migration patterns', detail: 'Moving from custom wrappers to standard elements' },
    { title: '15:30 · Wrap-up', detail: 'Next milestones and feedback notes' },
  ],
  notes: [
    { title: 'Image list', detail: 'Responsive labelled gallery with optional captions and links.' },
    { title: 'Scroll area', detail: 'Named, keyboard-focusable scroll region with Material scrollbar colours.' },
    { title: 'Long list', detail: 'Virtualized list for large collections with sticky keyboard focus.' },
    { title: 'Transfer list', detail: 'Move items between two lists with keyboard and selection controls.' },
    { title: 'Date-time picker', detail: 'Combined date and time selection in a single flow.' },
    { title: 'Duration picker', detail: 'Hours, minutes, and seconds input for timers and schedules.' },
  ],
};

export const scrollAreaComponent: ComponentDefinition<ScrollAreaConfig> = {
  group: 'Add-ons',
  name: 'Scroll area',
  factory: 'createScrollArea',
  variable: 'area',
  description: 'Give overflowing content a named, keyboard-focusable scroll region.',
  summary: 'Wrap overflowing content in a named, focusable scroll region.',
  styles: ['list'],
  controls: [
    ...section('Content', [
      choose('content', 'Content', scrollAreaContents, 'schedule', 'select'),
      text('label', 'Label', 'Schedule sessions'),
    ]),
    ...section('Layout', [
      choose('maxHeight', 'Max height', scrollAreaHeights, '180px'),
    ]),
  ],
  scenarios: [
    {
      id: 'workshop-schedule',
      name: 'Workshop schedule',
      description: 'Scroll a named session list inside a compact bounded region.',
      options: { content: 'schedule', label: 'Schedule sessions', maxHeight: '120px' },
      source: 'https://github.com/floor/material-addons/blob/main/src/components/scroll-area/README.md',
    },
    {
      id: 'release-notes',
      name: 'Release notes',
      description: 'Browse release highlights inside a keyboard-focusable scroll region.',
      options: { content: 'notes', label: 'Release notes', maxHeight: '180px' },
      source: 'https://github.com/floor/material-addons/blob/main/src/components/scroll-area/README.md',
    },
  ],
  config: (state): ScrollAreaConfig => ({
    label: string(state, 'label').trim() || 'Scroll area',
  }),
};

export const scrollAreaHeight = (state: ComponentState): typeof scrollAreaHeights[number] =>
  pick(state, 'maxHeight', scrollAreaHeights, '180px');

export const scrollAreaContent = (state: ComponentState): typeof scrollAreaContents[number] =>
  pick(state, 'content', scrollAreaContents, 'schedule');
