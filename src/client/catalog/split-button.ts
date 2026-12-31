// The split-button card: <m-split-button>. The header is a shop, At a glance a walk on the map of Rome (data/scenes).
import 'material/elements/css/split-button';
import { defineSplitButton } from 'material/elements';
import { fillCart } from '../../../data/scenes/fill-cart.js';
import { walkThere } from '../../../data/scenes/walk-there.js';
import { runScene } from './scene-app';

export const define = (visual?: Element): void | (() => void) => {
  defineSplitButton();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  return runScene(visual, 'data-shop-app', fillCart) ?? runScene(visual, 'data-walk-app', walkThere);
};
