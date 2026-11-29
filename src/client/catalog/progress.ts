// The progress card: <m-progress>.
import 'material/elements/css/progress';
import { defineProgress } from 'material/elements';

export const define = (visual?: Element): void => {
  defineProgress();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
};
