import { createDateTimeRange } from 'material-addons/components/date-time-range';

export const define = (visual: Element): (() => void) => {
  const control = createDateTimeRange({
    label: 'Workshop window',
    value: '2026-03-08T02:30/2026-03-08T04:00',
  });
  visual.replaceChildren(control.element);
  return () => control.destroy();
};
