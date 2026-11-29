// The select card: <m-select>.
import { define as defineButtonCard } from './button';
import 'material/elements/css/select';
import { defineSelect } from 'material/elements';

export const define = (visual?: Element): void => {
  defineButtonCard();
  defineSelect();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
};
