// The radios card: <m-radios>.
import { define as defineButtonCard } from './button';
import 'material/elements/css/radios';
import { defineRadios } from 'material/elements';
import { chooseDelivery } from '../../../data/scenes/choose-delivery.js';
import { runScene } from './scene-app';

export const define = (visual?: Element): void | (() => void) => {
  defineButtonCard();
  defineRadios();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  return runScene(visual, 'data-delivery-app', chooseDelivery);
};
