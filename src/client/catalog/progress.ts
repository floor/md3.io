// The progress card: <m-progress>.
import 'material/elements/css/progress';
import { defineProgress } from 'material/elements';
import { runWaitApp } from './wait-app';

export const define = (visual?: Element): void | (() => void) => {
  defineProgress();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.matches('.catalog-visual--progress')) return runWaitApp(visual);
};
