// The button card: <m-button>.
import 'material/elements/css/button';
import { defineButton } from 'material/elements';
import { answerRequest } from '../../../data/scenes/answer-request.js';
import { runScene } from './scene-app';

export const define = (visual?: Element): void | (() => void) => {
  defineButton();
  // A figure may stand its buttons in a card.
  if (visual?.querySelector('m-card')) void import('./card').then(card => card.define());
  return runScene(visual, 'data-request-app', answerRequest);
};
