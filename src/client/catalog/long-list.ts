import { createLongList } from 'material-addons/components/long-list';
import { longListItems } from '../../shared/content/long-list';

export const define = (visual: Element): (() => void) => {
  const control = createLongList({
    data: { items: longListItems(100, true, false) },
    options: { ariaLabel: 'Activity log', height: 140 },
  });
  visual.replaceChildren(control.element);
  return () => control.destroy();
};
