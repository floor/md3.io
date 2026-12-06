// The split-button card: <m-split-button>.
import 'material/elements/css/split-button';
import { defineSplitButton } from 'material/elements';

export const define = (visual?: Element): void => {
  defineSplitButton();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
};
