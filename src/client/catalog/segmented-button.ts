// The segmented button card: <m-segmented-button>, an opt-in element outside material/elements.
// In the header's downloads screen, choosing Songs, Albums or Podcasts shows that list (glance.ts); At a glance is a
// travel app (data/scenes/find-places.js).
import 'material/elements/css/ripple';
import 'material/elements/css/segmented-button';
import { defineSegmentedButton } from 'material/components/segmented-button/element';
import { symbols } from '../../shared/icons';
import { findPlaces } from '../../../data/scenes/find-places.js';
import { glanceLists } from './glance';
import { runScene } from './scene-app';

// The downloads' play buttons: one plays at a time, and shows what stops it.
const playOne = (visual?: Element): void | (() => void) => {
  const app = visual?.querySelector('[data-places]');
  if (!app) return;
  let playing: Element | undefined;
  const set = (button: Element, on: boolean) => {
    button.setAttribute('icon', on ? symbols.pauseCircle : symbols.playCircle);
    button.setAttribute('aria-label', `${on ? 'Pause' : 'Play'} ${button.getAttribute('data-play')}`);
  };
  // The list takes the buttons into its own root: the press is found on its path.
  const press = (event: Event) => {
    const button = event.composedPath().find((target): target is Element => target instanceof Element && target.hasAttribute('data-play'));
    if (!button) return;
    if (playing) set(playing, false);
    playing = playing === button ? undefined : button;
    if (playing) set(playing, true);
  };
  app.addEventListener('click', press);
  return () => app.removeEventListener('click', press);
};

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
