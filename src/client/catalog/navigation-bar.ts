// The navigation-bar card: <m-navigation-bar>. In a component's At a glance screen, choosing a
// destination shows its list (glance.ts).
import 'material/elements/css/navigation-bar';
import { defineNavigationBar } from 'material/elements';
import { glanceLists } from './glance';

export const define = (visual?: Element): void | (() => void) => {
  defineNavigationBar();
  // A figure's scene may be a scaffold, and hold lists.
  if (visual?.querySelector('m-scaffold')) void import('./scaffold').then(scene => scene.define());
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  return glanceLists(visual);
};
