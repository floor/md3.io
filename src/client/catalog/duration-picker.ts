import { createDurationPicker } from 'material-addons/components/duration-picker';

export const define = (visual: Element): (() => void) => {
  const control = createDurationPicker({ label: 'Rest interval', value: 90, max: 7200 });
  visual.replaceChildren(control.element);
  return () => control.destroy();
};
