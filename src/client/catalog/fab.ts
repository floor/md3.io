// The fab card: <m-fab>.
import 'material/elements/css/fab';
import { defineFab } from 'material/elements';
import { runFabApp } from './fab-app';

export const define = (visual?: Element): void | (() => void) => {
  defineFab();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  return runFabApp(visual);
};
