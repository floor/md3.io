// The fab-menu card: <m-fab-menu> and its <m-fab-menu-item> declarations.
import 'material/elements/css/fab-menu';
import { defineFabMenu } from 'material/elements';
import { addToLibrary } from '../../../data/scenes/add-to-library.js';
import { runFabApp } from './fab-app';
import { runScene } from './scene-app';

export const define = (visual?: Element): void | (() => void) => {
  defineFabMenu();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  return runScene(visual, 'data-library-app', addToLibrary) ?? runFabApp(visual);
};
