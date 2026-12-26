// The loading-indicator card: <m-loading-indicator>.
import 'material/elements/css/loading-indicator';
import { defineLoadingIndicator } from 'material/elements';
import { runWaitApp } from './wait-app';

export const define = (visual?: Element): void | (() => void) => {
  defineLoadingIndicator();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  return runWaitApp(visual);
};
