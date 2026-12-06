// The scaffold's registry entry. material's scaffold is an opt-in entry, material/components/scaffold, outside the
// `material` index. M3 names it in Foundations, Layout (https://m3.material.io/foundations/layout/scaffold/overview,
// read 2026-12-06): "A fundamental UI design structure that provides a standard platform for assembling key
// components". Its Overview is drawn on the server (src/server/component-properties.ts); it has no playground yet.
import type { ScaffoldConfig } from 'material/components/scaffold';
import { type ComponentState, choose, pick, section } from './types';

const layouts = ['list-detail', 'supporting-pane', 'feed', 'single-pane'] as const;

export const scaffoldComponent = {
  group: 'Layout', name: 'Scaffold', factory: 'createScaffold', variable: 'scaffold',
  description: 'A frame for a screen: bars, rails and panes, arranged by the width it is given.',
  summary: 'Bars, rails and panes, arranged by width.',
  styles: ['scaffold'],
  scenarios: [],
  controls: [...section('Layout', [choose('layout', 'Layout', layouts, 'list-detail', 'select')])],
  config: (state: ComponentState): ScaffoldConfig => ({ layout: pick(state, 'layout', layouts, 'list-detail') }),
};
