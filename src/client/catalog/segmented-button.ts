// The segmented button card: <m-segmented-button>, an opt-in element outside material/elements.
// In the header's downloads screen, choosing Songs, Albums or Podcasts shows that list; in At a glance's data
// usage, Overall or Daily shows that period (glance.ts).
import 'material/elements/css/ripple';
import 'material/elements/css/segmented-button';
import { defineSegmentedButton } from 'material/components/segmented-button/element';
import { glanceLists } from './glance';

export const define = (visual?: Element): void | (() => void) => {
  defineSegmentedButton();
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  // The data usage screen's back button and amount bar.
  if (visual?.querySelector('m-icon-button')) void import('./icon-button').then(scene => scene.define());
  if (visual?.querySelector('m-progress')) void import('./progress').then(scene => scene.define(visual));
  return glanceLists(visual);
};
