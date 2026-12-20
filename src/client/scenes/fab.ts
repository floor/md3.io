// FAB playground scenes. Each named scenario keeps the live button and floats it
// over the surface the guidelines describe. Default draws the button alone.
import createCard from 'material/components/card';
import createFab from 'material/components/fab';
import createList from 'material/components/list';
import { components, type ComponentState } from '../../shared/components';
import { string } from '../../shared/content/types';

type Destroyable = { element: HTMLElement; destroy(): void };
type SceneId = 'none' | 'compose' | 'create' | 'add';

/** Which scene the current controls still describe. The label is the scenario's own. */
export const fabSceneId = (state: ComponentState): SceneId => {
  switch (string(state, 'ariaLabel')) {
    case 'Compose': return 'compose';
    case 'Create': return 'create';
    case 'Add': return 'add';
    default: return 'none';
  }
};

const pin = (fab: HTMLElement, place: string) => {
  if (!place || place === 'center') return;
  const [block, inline] = place.split('-');
  fab.style.position = 'absolute';
  fab.style.zIndex = '1';
  fab.style.top = block === 'top' ? '16px' : 'auto';
  fab.style.bottom = block === 'bottom' ? '16px' : 'auto';
  fab.style.left = inline === 'left' ? '16px' : 'auto';
  fab.style.right = inline === 'right' ? '16px' : 'auto';
};

export function createFabScene(state: ComponentState, clicked: () => void): Destroyable {
  const button = createFab(components.fab.config(state));
  if (state.lowered) button.lower();
  button.on('click', clicked);
  const scene = fabSceneId(state);
  if (scene === 'none') return button;

  const rows = scene === 'compose'
    ? { title: 'Inbox', items: [['Alex', 'The notes from Friday'], ['Sam', 'Trail photos']] }
    : scene === 'create'
      ? { title: 'Projects', items: [['Trail guide', 'Updated today'], ['Field notes', 'Shared with the team']] }
      : { title: 'Collection', items: [['Coast path', '12 photos'], ['Harbor', '4 photos']] };
  const list = createList({
    ariaLabel: rows.title,
    items: rows.items.map(([headline, supportingText], index) => ({ id: String(index), headline, supportingText })),
  });
  const card = createCard({ variant: 'outlined', header: { title: rows.title } });
  card.element.style.position = 'relative';
  card.element.style.width = 'min(100%, 360px)';
  card.element.style.minHeight = '220px';
  card.element.style.overflow = 'visible';
  const place = string(state, 'position');
  list.element.style.paddingBottom = place.startsWith('top') ? '8px' : '72px';
  if (place.startsWith('top')) {
    const header = card.element.querySelector<HTMLElement>('[class*="header"]');
    if (header) header.style[place.endsWith('right') ? 'paddingInlineEnd' : 'paddingInlineStart'] = '104px';
    list.element.style.paddingTop = '80px';
  }
  pin(button.element, string(state, 'position'));
  card.element.append(list.element, button.element);
  return {
    element: card.element,
    destroy: () => { card.destroy(); list.destroy(); button.destroy(); },
  };
}
