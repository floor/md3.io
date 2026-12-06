// The date picker card: the real modal range picker, on the current month, seven days from a week from today.
// The Overview's figures (src/server/component-properties.ts) are built from the options their code shows.
import 'material/elements/css/button';
// Its month arrows and mode toggle are material icon buttons (stylePickerButton): their styles, in the shadow root.
import 'material/elements/css/icon-button';
import 'material/elements/css/datepicker';
import createDatePicker from 'material/components/datepicker';
import { figure, inPlace, surface } from './surface';

const fromToday = (days: number): Date => { const today = new Date(); return new Date(today.getFullYear(), today.getMonth(), today.getDate() + days); };

export const define = (): void => {
  surface('md3-catalog-datepicker', ['progress', 'button', 'icon-button', 'datepicker'], () =>
    inPlace(() => createDatePicker({ variant: 'modal', selectionMode: 'range', value: [fromToday(7), fromToday(13)], label: 'Select dates', animate: false }) as never));
  figure('md3-catalog-datepicker-figure', ['progress', 'button', 'icon-button', 'datepicker'], options => inPlace(() => createDatePicker({ animate: false, ...options } as never) as never));
};
