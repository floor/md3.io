// The segmented button card: <m-segmented-button>, an opt-in element outside material/elements.
// In the header's downloads screen, choosing Songs, Albums or Podcasts shows that list (glance.ts); At a glance is a
// travel app (data/scenes/find-places.js).
import 'material/elements/css/ripple';
import 'material/elements/css/segmented-button';
import { defineSegmentedButton } from 'material/components/segmented-button/element';
import { findPlaces } from '../../../data/scenes/find-places.js';
import { glanceLists } from './glance';
import { playOne } from './play-one';
import { runScene } from './scene-app';

export const define = (visual?: Element): void | (() => void) => {
  defineSegmentedButton();
  if (visual?.querySelector('[data-travel-app]')) return runScene(visual, 'data-travel-app', findPlaces);
  if (visual?.querySelector('m-list')) void import('./list').then(scene => scene.define());
  if (visual?.querySelector('m-icon-button')) void import('./icon-button').then(scene => scene.define());
  if (visual?.querySelector('m-scaffold')) void import('./scaffold').then(scene => scene.define());
  if (visual?.querySelector('m-app-bar')) void import('./app-bar').then(scene => scene.define());
  const stops = [glanceLists(visual), playOne(visual)];
  return () => stops.forEach(stop => stop?.());
};
