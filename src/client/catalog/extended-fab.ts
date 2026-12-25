// The extended-fab card: <m-extended-fab>.
import 'material/elements/css/extended-fab';
import { defineExtendedFab } from 'material/elements';
import { runFabApp } from './fab-app';

export const define = (visual?: Element): void | (() => void) => {
  defineExtendedFab();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  return runFabApp(visual);
};
