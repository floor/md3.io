// The Card card: <m-card>, with <m-button> from that card's module. In a card's Anatomy figure
// (src/server/component-properties.ts), numbered callouts are placed on the parts it measures.
import 'material/elements/css/card';
import { defineCard } from 'material/elements';
import { define as defineButtonCard } from './button';
import { anatomy } from './anatomy';
import { openTrip } from '../../../data/scenes/open-trip.js';
import { runScene } from './scene-app';

export const define = (visual?: Element): void | (() => void) => {
  defineButtonCard();
  defineCard();
  if (visual?.querySelector('m-scaffold')) {
    void Promise.all([import('material/elements/css/scaffold'), import('material/components/scaffold/element')]).then(([, { defineScaffold }]) => defineScaffold());
  }
  return runScene(visual, 'data-trips-app', openTrip) ?? (visual ? anatomy(visual) : undefined);
};
