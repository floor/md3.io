import { createDateTimePicker } from 'material-addons/components/date-time-picker';

export const define = (visual: Element): (() => void) => {
  const control = createDateTimePicker({ label: 'Appointment', name: 'appointment' });
  visual.replaceChildren(control.element);
  return () => control.destroy();
};
