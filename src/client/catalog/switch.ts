// The switch card: <m-switch>.
import 'material/elements/css/switch';
import { defineSwitch } from 'material/elements';

export const define = (visual?: Element): void => {
  defineSwitch();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
};
