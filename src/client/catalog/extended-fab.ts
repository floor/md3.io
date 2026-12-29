// The extended-fab card: <m-extended-fab>.
import 'material/elements/css/extended-fab';
import { defineExtendedFab } from 'material/elements';
import { composeMessage } from '../../../data/scenes/compose-message.js';
import { runFabApp } from './fab-app';
import { runScene } from './scene-app';

export const define = (visual?: Element): void | (() => void) => {
  defineExtendedFab();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  return runScene(visual, 'data-compose-app', composeMessage) ?? runFabApp(visual);
};
