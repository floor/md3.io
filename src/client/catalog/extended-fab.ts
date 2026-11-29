// The extended-fab card: <m-extended-fab>.
import 'material/elements/css/extended-fab';
import { defineExtendedFab } from 'material/elements';

export const define = (visual?: Element): void => {
  defineExtendedFab();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
};
