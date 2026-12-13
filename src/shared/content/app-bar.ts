// The app bar's playground content: the action buttons both app bars share, the
// named bars, what a preview adds beside their configs, and its registry entry.
import type { IconButtonConfig } from 'material/components/icon-button';
import type { FabConfig } from 'material/components/fab';
import type { AppBarConfig } from 'material/components/top-app-bar';
import { symbols } from '../icons';
import { type ComponentState, type Control, type Scenario, bool, choose, iconByName, pick, section, string, text, toggle } from './types';

/** A filled button a named bar puts in the trailing slot. */
export interface AppBarButton {
  text: string;
  icon: string;
  variant: 'filled';
}

interface BarContext {
  name: string;
  actions: readonly IconButtonConfig[];
  trailingButton?: AppBarButton;
}

/**
 * Named bars from m3.material.io/components/app-bars/guidelines (read 6 October
 * 2026). `default` is not here: today's library bar stays exactly as it was.
 */
const barContexts: Record<string, BarContext> = {
  'trail-guide': {
    name: 'Trail guide',
    actions: [{ icon: symbols.bookmark, ariaLabel: 'Bookmark', variant: 'tonal' }],
  },
  'article-review': {
    name: 'Article review',
    actions: [{ icon: symbols.share, ariaLabel: 'Share', variant: 'tonal' }],
  },
  'media-attachment': {
    name: 'Media attachment',
    actions: [],
    trailingButton: { text: 'Send', icon: symbols.send, variant: 'filled' },
  },
  'article-reader': {
    name: 'Article reader',
    actions: [{ icon: symbols.share, ariaLabel: 'Share', variant: 'standard' }],
  },
};

const barContext = (state: ComponentState): BarContext | undefined => barContexts[string(state, 'context')];
const barTypes = ['small', 'center', 'medium', 'large', 'medium-flexible', 'large-flexible'] as const;
export const isFlexibleAppBar = (type: ComponentState[string] | undefined) => type === 'medium-flexible' || type === 'large-flexible';
export const appBarImage = (state: ComponentState) => isFlexibleAppBar(state.type) && state.showImage === true
  ? { src: '/favicon.svg', alt: '', width: 24, height: 24 }
  : undefined;

export const appBarActions = (state: ComponentState): IconButtonConfig[] => ['heart', 'bookmark', 'send'].slice(0, Number(state.actions)).map(icon => ({ icon: iconByName(icon), ariaLabel: { heart: 'Favorite', bookmark: 'Bookmark', send: 'Share' }[icon] ?? icon, variant: 'standard' }));

/** What an app bar preview adds beside its config: the icon buttons, a trailing button, the FAB, and the state it is put in. */
export function appBarContent(state: ComponentState): { leading?: IconButtonConfig; actions: IconButtonConfig[]; trailingButton?: AppBarButton; fab?: FabConfig; scrolled?: boolean; visible?: boolean } {
  const named = barContext(state);
  if (!named) return { ...(state.leading ? { leading: { icon: iconByName('menu'), ariaLabel: 'Open navigation' } } : {}), actions: appBarActions(state), scrolled: state.scrolled === true };
  return {
    ...(state.leading ? { leading: { icon: symbols.arrowBack, ariaLabel: 'Back' } } : {}),
    actions: [...named.actions],
    ...(named.trailingButton ? { trailingButton: named.trailingButton } : {}),
    scrolled: state.scrolled === true,
  };
}

const contextControl: Control = {
  ...choose('context', 'Context', ['default', 'trail-guide', 'article-review', 'media-attachment', 'article-reader'], 'default', 'select'),
  labels: { default: 'Default', ...Object.fromEntries(Object.entries(barContexts).map(([id, set]) => [id, set.name])) },
};

/**
 * The app bar's scenarios, from m3.material.io (read 6 October 2026). Options
 * name playground controls only. Each bar is the figure's bar: a back button, the
 * title, and the action the figure shows.
 */
const appBarScenarios: readonly Scenario[] = [
  {
    id: 'trail-guide', name: 'Trail guide', source: 'https://m3.material.io/components/app-bars/guidelines',
    description: 'A large bar for a trail guide, with a bookmark.',
    options: { context: 'trail-guide', type: 'large', title: 'Top 10 hiking trails', leading: true, scrolled: false, actions: '1' },
  },
  {
    id: 'article-review', name: 'Article review', source: 'https://m3.material.io/components/app-bars/guidelines',
    description: 'A medium bar for a review of sushi spots, with a share action.',
    options: { context: 'article-review', type: 'medium', title: 'The best sushi spots in Los Angeles and Orange County', leading: true, scrolled: false, actions: '1' },
  },
  {
    id: 'media-attachment', name: 'Media attachment', source: 'https://m3.material.io/components/app-bars/guidelines',
    description: 'A small bar over an image, with a Send button.',
    options: { context: 'media-attachment', type: 'small', title: 'Image', leading: true, scrolled: false, actions: '0' },
  },
  {
    id: 'article-reader', name: 'Article reader', source: 'https://m3.material.io/components/app-bars/guidelines',
    description: 'A small bar for an article, scrolled, with a share action.',
    options: { context: 'article-reader', type: 'small', title: 'Material 3', leading: true, scrolled: true, actions: '1' },
  },
];

export const appBarComponent = {
  group: 'Navigation', name: 'App bars', factory: 'createAppBar', variable: 'topBar',
  description: 'Give a view its title and actions. Explore bar sizes and the scrolled appearance.',
  summary: 'A title, navigation, and contextual actions.', styles: ['top-app-bar', 'icon-button'],
  // The Send button and scenario scene surfaces: the preview only.
  previewStyles: ['button', 'card', 'list', 'divider'],
  scenarios: appBarScenarios,
  controls: [
    ...section('Appearance', [
      { ...choose('type', 'Type', barTypes, 'small', 'select'), labels: { center: 'Centre-aligned', 'medium-flexible': 'Medium flexible', 'large-flexible': 'Large flexible' } },
      toggle('scrolled', 'Scrolled state'), toggle('compressible', 'Compressible', true),
    ]),
    ...section('Content', [
      contextControl, text('title', 'Title', 'My library'),
      { ...text('subtitle', 'Subtitle', ''), replaced: 'appBarFlexible' },
      { ...toggle('centerTitle', 'Centre title'), replaced: 'appBarFlexible' },
      { ...toggle('showImage', 'Show image'), replaced: 'appBarFlexible' },
      toggle('leading', 'Navigation button', true), { ...choose('actions', 'Action count', ['0', '1', '2'], '1'), enabledWhen: 'contextDefault' },
    ]),
  ],
  config: (state: ComponentState): AppBarConfig => ({
    type: pick(state, 'type', barTypes, 'small'),
    title: string(state, 'title'),
    ...(isFlexibleAppBar(state.type) && state.subtitle ? { subtitle: string(state, 'subtitle') } : {}),
    ...(isFlexibleAppBar(state.type) && state.centerTitle === true ? { titleAlign: 'center' } : {}),
    compressible: bool(state, 'compressible'),
    scrollable: false,
  }),
};
