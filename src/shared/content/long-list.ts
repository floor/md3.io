import type { LongListConfig, LongListItem } from 'material-addons/components/long-list';
import { bool, choose, pick, section, string, text, toggle, type ComponentDefinition } from './types';

const counts = ['200', '1000', '5000'] as const;
const heights = ['280', '360', '440'] as const;

const actions = [
  'Published release notes',
  'Updated token export',
  'Merged pull request',
  'Verified accessibility checks',
  'Deployed preview build',
  'Synced component fixtures',
  'Reviewed layout snapshots',
  'Closed stale issue',
] as const;

const owners = ['Ada Lovelace', 'Grace Hopper', 'Katherine Johnson', 'Alan Turing', 'Margaret Hamilton'] as const;

export function longListItems(count: number, sections: boolean, supportingText: boolean): LongListItem[] {
  const sectionSize = Math.max(25, Math.floor(count / 10));
  return Array.from({ length: count }, (_, index) => ({
    id: `event-${index + 1}`,
    headline: `${actions[index % actions.length]} #${index + 1}`,
    ...(supportingText ? { supportingText: `${owners[index % owners.length]} · Workspace audit` } : {}),
    ...(sections ? { section: `Batch ${Math.floor(index / sectionSize) + 1}` } : {}),
  }));
}

export const longListComponent: ComponentDefinition<LongListConfig> = {
  group: 'Add-ons',
  name: 'Long list',
  factory: 'createLongList',
  variable: 'list',
  description: 'Render thousands of rows in a virtualized list with section headings and keyed keyboard focus.',
  summary: 'Virtualize large collections with section headings and sticky focus.',
  styles: [],
  previewLayout: 'fill',
  controls: [
    ...section('Content', [
      text('title', 'Title', 'Activity log'),
      text('summary', 'Summary', 'Recent workspace events'),
      choose('count', 'Items', counts, '1000'),
    ]),
    ...section('Appearance', [
      toggle('sections', 'Section headings', true),
      toggle('supportingText', 'Supporting text', true),
      choose('height', 'Height (px)', heights, '360'),
    ]),
  ],
  scenarios: [
    {
      id: 'activity-log',
      name: 'Activity log',
      description: 'Scroll 1,000 grouped workspace events with keyboard navigation.',
      options: { title: 'Activity log', summary: 'Recent workspace events', count: '1000', sections: true, supportingText: true, height: '360' },
      source: 'https://github.com/floor/material-addons/tree/main#long-list',
    },
    {
      id: 'directory-index',
      name: 'Directory index',
      description: 'Browse 5,000 compact single-line records in a fixed-height viewport.',
      options: { title: 'Directory index', summary: 'All indexed records', count: '5000', sections: false, supportingText: false, height: '280' },
      source: 'https://github.com/floor/material-addons/tree/main#long-list',
    },
  ],
  config: (state): LongListConfig => {
    const title = string(state, 'title');
    const summary = string(state, 'summary');
    const count = Number(pick(state, 'count', counts, '1000'));
    const height = Number(pick(state, 'height', heights, '360'));
    return {
      data: { items: longListItems(count, bool(state, 'sections'), bool(state, 'supportingText')) },
      options: {
        ...(title ? { title } : {}),
        ...(summary ? { summary } : {}),
        ariaLabel: title || 'Long list',
        height,
      },
    };
  },
};
