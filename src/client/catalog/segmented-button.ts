// The segmented button card: <m-segmented-button>, an opt-in element outside material/elements.
// In the header's downloads screen, choosing Songs, Albums or Podcasts shows that list (glance.ts).
import 'material/elements/css/ripple';
import 'material/elements/css/segmented-button';
import { defineSegmentedButton } from 'material/components/segmented-button/element';
import { glanceLists } from './glance';

export const define = (visual?: Element): void | (() => void) => {
  defineSegmentedButton();
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  return glanceLists(visual);
};
