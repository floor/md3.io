// The fab-menu card: <m-fab-menu> and its <m-fab-menu-item> declarations.
import 'material/elements/css/fab-menu';
import { defineFabMenu } from 'material/elements';

export const define = (visual?: Element): void => {
  defineFabMenu();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
};
