import { createImageList } from 'material-addons/components/image-list';
import { imageListItems } from '../../shared/content/image-list';

export const define = (visual: Element): (() => void) => {
  const control = createImageList({
    data: { items: imageListItems('harbour', true, false).slice(0, 2) },
    options: { ariaLabel: 'Walk photos' },
  });
  visual.replaceChildren(control.element);
  return () => control.destroy();
};
