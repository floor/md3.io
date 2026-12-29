// The split-button card: <m-split-button>.
import 'material/elements/css/split-button';
import { defineSplitButton } from 'material/elements';
import { answerInvite } from '../../../data/scenes/answer-invite.js';
import { runScene } from './scene-app';

export const define = (visual?: Element): void | (() => void) => {
  defineSplitButton();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  return runScene(visual, 'data-invite-app', answerInvite);
};
