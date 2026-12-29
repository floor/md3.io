// The date picker card: the real modal range picker, on the current month, seven days from a week from today.
// The Overview's figures (src/server/component-properties.ts) are built from the options their code shows.
import 'material/elements/css/button';
// Its month arrows and mode toggle are material icon buttons (stylePickerButton): their styles, in the shadow root.
import 'material/elements/css/icon-button';
import 'material/elements/css/datepicker';
import createDatePicker from 'material/components/datepicker';
import { runPickerApp } from './picker-app';
import { figure, inPlace, overApp, surface, tellApp } from './surface';

const fromToday = (days: number): Date => { const today = new Date(); return new Date(today.getFullYear(), today.getMonth(), today.getDate() + days); };

/** The picker of an app in a device (src/server/picker-screens.ts), over it: it opens again on the dates last chosen. */
const inApp = (options: Record<string, unknown>) => {
  let value = options.value;
  return overApp((_, asked) => {
    const picker = createDatePicker({ animate: asked, ...options, value } as never);
    picker.on('change', ((picked: { value: Date | [Date, Date] | null }) => {
      if (!picked.value) return;
      value = picked.value;
      const [start, end] = [picked.value].flat();
      tellApp(picker.element, { value: start!, end });
    }) as never);
    return picker as never;
  });
};

export const define = (visual?: Element): void | (() => void) => {
  surface('md3-catalog-datepicker', ['progress', 'button', 'icon-button', 'datepicker'], () =>
    inPlace(() => createDatePicker({ variant: 'modal', selectionMode: 'range', value: [fromToday(7), fromToday(13)], label: 'Select dates', animate: false }) as never));
  figure('md3-catalog-datepicker-figure', ['progress', 'button', 'icon-button', 'datepicker'], (options, scene) => scene.in === 'app' ? inApp(options) : inPlace(() => createDatePicker({ animate: false, ...options } as never) as never));
  const event = visual?.querySelector<HTMLElement>('[data-event-app]');
  if (event) {
    let stopped = false, stop: (() => void) | undefined;
    void import('./event-app').then(({ runEventApp }) => { if (!stopped) stop = runEventApp(event); });
    return () => { stopped = true; stop?.(); };
  }
  return runPickerApp(visual);
};
