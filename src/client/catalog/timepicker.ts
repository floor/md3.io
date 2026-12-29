// The time picker card: the real time picker, shown open in the card. The Overview's figures
// (src/server/component-properties.ts) are built from the options their code shows.
import 'material/elements/css/button';
// The mode toggle is a material icon button (stylePickerButton): its styles, in the figure's shadow root.
import 'material/elements/css/icon-button';
import 'material/elements/css/timepicker';
import createTimePicker from 'material/components/timepicker';
import { timepickerDefaults } from './defaults';
import { runPickerApp } from './picker-app';
import { figure, inPlace, overApp, surface, tellApp } from './surface';

/** The time now, as the picker reads it: 07:05. */
const currentTime = (): string => { const now = new Date(); return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`; };

/** The picker of an app in a device (src/server/picker-screens.ts): in its page, each choice told; or over it, on OK. */
const inApp = (options: Record<string, unknown>) => {
  const make = (event: 'change' | 'confirm', value?: string) => {
    const picker = createTimePicker({ ...options, ...(value ? { value } : {}) } as never);
    picker.on(event, ((picked: { value: string }) => tellApp(picker.element, picked)) as never);
    return picker as never;
  };
  return options.inline ? inPlace(() => make('change')) : overApp(value => make('confirm', value));
};

export const define = (visual?: Element): void | (() => void) => {
  surface('md3-catalog-timepicker', ['progress', 'button', 'icon-button', 'timepicker'], () =>
    inPlace(() => createTimePicker({ ...timepickerDefaults, value: '11:00' }) as never));
  // `value: 'now'` (the home's card, server.ts): the reader's own time, from their clock (the owner, 2026-12-05).
  figure('md3-catalog-timepicker-figure', ['progress', 'button', 'icon-button', 'timepicker'], (options, scene) => scene.in === 'app' ? inApp(options) : inPlace(() => createTimePicker((options.value === 'now' ? { ...options, value: currentTime() } : options) as never) as never));
  // The alert (src/server/scroll-screens.ts): its fields and its picker are elements, which the scroll fields page's script runs.
  if (visual?.querySelector('[data-fields-app]')) {
    let stop: void | (() => void), gone = false;
    void import('./scroll-fields').then(scene => { if (!gone) stop = scene.define(visual); });
    return () => { gone = true; stop?.(); };
  }
  return runPickerApp(visual);
};
