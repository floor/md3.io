// The button card: <m-button>.
import 'material/elements/css/button';
import { defineButton } from 'material/elements';

export const define = (visual?: Element): void => {
  defineButton();
  // A figure may stand its buttons in a card.
  if (visual?.querySelector('m-card')) void import('./card').then(card => card.define());
};
