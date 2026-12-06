// The badge card: <m-badge>, with <m-icon-button> from that card's module.
import 'material/elements/css/badge';
import { defineBadge } from 'material/elements';
import { define as defineIconButtonCard } from './icon-button';

export const define = (visual?: Element): void => {
  defineIconButtonCard();
  defineBadge();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-navigation-bar')) void import('./navigation-bar').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
};
