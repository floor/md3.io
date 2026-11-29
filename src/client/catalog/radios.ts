// The radios card: <m-radios>.
import { define as defineButtonCard } from './button';
import 'material/elements/css/radios';
import { defineRadios } from 'material/elements';

export const define = (visual?: Element): void => {
  defineButtonCard();
  defineRadios();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
};
