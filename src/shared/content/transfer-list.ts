import type { TransferListConfig, TransferListData } from 'material-addons/components/transfer-list';
import { bool, choose, section, string, text, toggle, type ComponentDefinition } from './types';

const source = 'https://github.com/floor/material-addons/blob/main/src/components/transfer-list/README.md#transfer-list';
const views: Record<string, TransferListData> = {
  columns: {
    source: [{ id: 'status', label: 'Status' }, { id: 'priority', label: 'Priority' }, { id: 'updated', label: 'Updated' }],
    target: [{ id: 'title', label: 'Title' }, { id: 'owner', label: 'Owner' }],
  },
  reviewers: {
    source: [{ id: 'nora', label: 'Nora Chen' }, { id: 'sam', label: 'Sam Ortiz' }, { id: 'jo', label: 'Jo Singh' }],
    target: [{ id: 'alex', label: 'Alex Kim' }],
  },
};
export const transferListComponent: ComponentDefinition<TransferListConfig> = {
  group: 'Add-ons',
  name: 'Transfer list',
  factory: 'createTransferList',
  variable: 'transferList',
  description: 'Move selected items between two named lists.',
  summary: 'Choose which fields, reviewers or other items belong in a set.',
  styles: ['list'],
  previewLayout: 'fill',
  controls: [
    ...section('Content', [
      { ...choose('items', 'Items', ['columns', 'reviewers'], 'columns'), labels: { columns: 'Report columns', reviewers: 'Reviewers' } },
      text('sourceLabel', 'Source label', 'Available columns'),
      text('targetLabel', 'Target label', 'Shown columns'),
    ]),
    ...section('Behavior', [toggle('disabled', 'Disabled')]),
  ],
  scenarios: [
    { id: 'report-columns', name: 'Report columns', description: 'Choose which fields appear in a project report.', options: {}, source },
    { id: 'review-team', name: 'Review team', description: 'Add reviewers to a document or remove them from the review team.', options: { items: 'reviewers', sourceLabel: 'Available reviewers', targetLabel: 'Assigned reviewers' }, source },
  ],
  config: state => ({
    data: views[string(state, 'items')] ?? views.columns,
    options: {
      sourceLabel: string(state, 'sourceLabel').trim() || 'Available',
      targetLabel: string(state, 'targetLabel').trim() || 'Selected',
      ariaLabel: state.items === 'reviewers' ? 'Review team' : 'Report columns',
      disabled: bool(state, 'disabled'),
      height: 160,
    },
  }),
};
