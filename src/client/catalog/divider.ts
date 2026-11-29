// The divider card: <m-divider>.
import { define as defineIconButtonCard } from './icon-button';
import 'material/elements/css/divider';
import { defineDivider } from 'material/elements';

export const define = (visual?: Element): void => {
  defineIconButtonCard();
  defineDivider();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
};
