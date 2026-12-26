// The badge card: <m-badge>, with <m-icon-button> from that card's module.
import 'material/elements/css/badge';
import { defineBadge } from 'material/elements';
import { runNewsApp } from './badge-app';
import { runChatApp } from './chat-app';
import { glanceLists } from './glance';
import { define as defineIconButtonCard } from './icon-button';

export const define = (visual?: Element): void | (() => void) => {
  defineIconButtonCard();
  defineBadge();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-navigation-bar')) void import('./navigation-bar').then(scene => scene.define());
  if (visual?.querySelector('m-navigation-rail')) void import('./navigation-rail').then(scene => scene.define());
  if (!visual?.querySelector('m-list')) return;
  void import('./list').then(scene => scene.define());
  const stops = [glanceLists(visual), runChatApp(visual), runNewsApp(visual)];
  return () => stops.forEach(stop => stop?.());
};
