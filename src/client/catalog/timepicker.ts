// The time picker card: the real time picker, shown open in the card. The Overview's figures
// (src/server/component-properties.ts) are built from the options their code shows.
import 'material/elements/css/button';
// The mode toggle is a material icon button (stylePickerButton): its styles, in the figure's shadow root.
import 'material/elements/css/icon-button';
import 'material/elements/css/timepicker';
import createTimePicker from 'material/components/timepicker';
import { timepickerDefaults } from './defaults';
import { figure, inPlace, surface } from './surface';

export const define = (): void => {
  surface('md3-catalog-timepicker', ['progress', 'button', 'icon-button', 'timepicker'], () =>
    inPlace(() => createTimePicker({ ...timepickerDefaults, value: '11:00' }) as never));
  figure('md3-catalog-timepicker-figure', ['progress', 'button', 'icon-button', 'timepicker'], options => inPlace(() => createTimePicker(options as never) as never));
};
