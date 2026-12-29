// The fab card: <m-fab>.
import 'material/elements/css/fab';
import { defineFab } from 'material/elements';
import { writeNote } from '../../../data/scenes/write-note.js';
import { runFabApp } from './fab-app';
import { runScene } from './scene-app';

export const define = (visual?: Element): void | (() => void) => {
  defineFab();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  return runScene(visual, 'data-notes-app', writeNote) ?? runFabApp(visual);
};
