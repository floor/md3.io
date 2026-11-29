// The icon-button card: <m-icon-button>.
import 'material/elements/css/icon-button';
import { defineIconButton } from 'material/elements';

export const define = (visual?: Element): void => {
  defineIconButton();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
};
