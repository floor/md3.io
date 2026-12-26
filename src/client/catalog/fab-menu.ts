// The fab-menu card: <m-fab-menu> and its <m-fab-menu-item> declarations.
import 'material/elements/css/fab-menu';
import { defineFabMenu } from 'material/elements';
import { runFabApp } from './fab-app';

export const define = (visual?: Element): void | (() => void) => {
  defineFabMenu();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  return runFabApp(visual);
};
