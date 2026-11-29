// The chips card: <m-chips>.
import { define as defineButtonCard } from './button';
import 'material/elements/css/chips';
import { defineChips } from 'material/elements';

export const define = (visual?: Element): void => {
  defineButtonCard();
  defineChips();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
};
