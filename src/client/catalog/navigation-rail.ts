// The navigation-rail card: <m-navigation-rail>. In a component's At a glance screen, choosing a
// destination shows its list (glance.ts).
import 'material/elements/css/navigation-rail';
import { defineNavigationRail } from 'material/elements';
import { glanceLists } from './glance';

export const define = (visual?: Element): void | (() => void) => {
  defineNavigationRail();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  return glanceLists(visual);
};
