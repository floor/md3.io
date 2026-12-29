// The tabs card: <md3-catalog-tabs>, the tabs factory in a surface (surface.ts).
// <m-tabs> takes the factory's default scrollable row, whose tabs start after a 52px
// edge padding; the card shows M3's fixed row instead (`scrollable: false`), the tabs
// dividing the row evenly, so the group, its indicator and the divider are centred.
import 'material/elements/css/tabs';
import createTabs from 'material/components/tabs';
import { symbols } from '../../shared/icons';
import { defineTabs } from 'material/elements';
import { openAlbum } from '../../../data/scenes/open-album.js';
import { glanceLists } from './glance';
import { runScene } from './scene-app';
import { surface } from './surface';

const destinations = [['inbox', 'Inbox', symbols.inbox], ['favorites', 'Favorites', symbols.heart], ['sent', 'Sent', symbols.send]] as const;

const tabs = (config: Record<string, unknown>) => () => createTabs({
  scrollable: false,
  tabs: destinations.map(([value, text, icon]) => ({ value, text, ...(config.icons === false ? {} : { icon }), state: value === 'inbox' ? 'active' : undefined })),
  ...(config.variant ? { variant: config.variant as 'primary' | 'secondary' } : {}),
});

export const define = (visual?: Element): void | (() => void) => {
  surface('md3-catalog-tabs', ['badge', 'progress', 'button', 'tabs'], tabs({}));
  // The Overview's playgrounds: the element itself.
  defineTabs();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.querySelector('m-app-bar')) void import('./app-bar').then(scene => scene.define());
  const stops = [glanceLists(visual), runScene(visual, 'data-library', openAlbum)];
  return () => stops.forEach(stop => stop?.());
};
