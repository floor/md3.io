import { createScrollArea } from 'material-addons/components/scroll-area';
import createList from 'material/components/list';
import { scrollAreaItems } from '../../shared/content/scroll-area';

export const define = (visual: Element): (() => void) => {
  const list = createList({
    items: scrollAreaItems.schedule.slice(0, 4).map((item, i) => ({
      id: `session-${i}`,
      headline: item.title,
    })),
    trackSelection: false,
  });
  const area = createScrollArea({ label: 'Schedule sessions', children: [list.element] });
  area.style.maxBlockSize = '120px';
  area.style.width = '100%';
  visual.replaceChildren(area);
  return () => { list.destroy(); area.remove(); };
};
