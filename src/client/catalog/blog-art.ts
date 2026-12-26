// A blog post's own art (src/server/blog-art.ts): the components its scene holds, defined as their cards define them.
import 'material/elements/css/progress';
import 'material/elements/css/switch';
import 'material/elements/css/list';
import 'material/elements/css/chips';
import { defineChips, defineList, defineProgress, defineSwitch } from 'material/elements';
import { define as defineDatepickerFigure } from './datepicker';

export const define = (visual?: Element): void | (() => void) => {
  if (!visual || visual.querySelector('m-progress')) defineProgress();
  if (!visual || visual.querySelector('m-switch')) defineSwitch();
  if (!visual || visual.querySelector('m-list')) defineList();
  if (!visual || visual.querySelector('m-chips')) defineChips();
  if (!visual || visual.querySelector('md3-catalog-datepicker-figure')) defineDatepickerFigure();
  // Connected fields: the text-field card defines the field and its group.
  if (!visual || visual.querySelector('m-text-field-group')) void import('./text-field').then(card => card.define(visual));
  // The scaffold: its bars, rail and panes, and the message its list opens.
  if (visual?.querySelector('m-scaffold')) {
    let stop: void | (() => void), gone = false;
    void import('./scaffold').then(card => { if (!gone) stop = card.define(visual); });
    return () => { gone = true; stop?.(); };
  }
};
