// The side-sheet card: <m-side-sheet>.
import 'material/elements/css/side-sheet';
import 'material/elements/css/list';
import { defineList, defineSideSheet } from 'material/elements';
import { define as defineButtonCard } from './button';
import { define as defineCheckboxCard } from './checkbox';

export const define = (): void => {
  defineButtonCard();
  defineCheckboxCard();
  // The shop's lamps (component-properties.ts).
  defineList();
  defineSideSheet();
};
