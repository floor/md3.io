// Icon button playground scenes. Each named scenario keeps the live button and
// puts it on the surface the guidelines describe. Default, and any state that
// no longer matches a scenario, draws the button alone.
import createCard from 'material/components/card';
import createIconButton from 'material/components/icon-button';
import { components, type ComponentState } from '../../shared/components';
import { string } from '../../shared/content/types';
import { symbols } from '../../shared/icons';

type Destroyable = { element: HTMLElement; destroy(): void };
type SceneId = 'none' | 'favorite' | 'reservation-date' | 'browse-albums' | 'raise-hand' | 'stop-timer';

/** Which scene the current controls still describe. The label is the scenario's own. */
export const iconButtonSceneId = (state: ComponentState): SceneId => {
  switch (string(state, 'ariaLabel')) {
    case 'Favorite': return 'favorite';
    case 'Choose a date': return 'reservation-date';
    case 'More albums': return 'browse-albums';
    case 'Raise hand': return 'raise-hand';
    case 'Stop': return 'stop-timer';
    default: return 'none';
  }
};

const fit = (card: Destroyable) => { card.element.style.width = 'min(100%, 320px)'; return card; };

export function createIconButtonScene(state: ComponentState, clicked: () => void, onSelected: (selected: boolean) => void, message: (text: string) => void): Destroyable {
  const button = createIconButton(components['icon-button'].config(state));
  button.on('click', clicked);
  button.on('change', ({ selected }) => onSelected(selected));
  const scene = iconButtonSceneId(state);
  if (scene === 'none') return button;

  const owned: Destroyable[] = [button];
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };
  const extra = (config: Parameters<typeof createIconButton>[0]) => {
    const control = createIconButton(config);
    owned.push(control);
    control.on('click', () => message(`${config.ariaLabel} clicked`));
    return control;
  };

  if (scene === 'raise-hand') {
    const card = createCard({ variant: 'outlined', header: { title: 'Voice call', subtitle: 'Alex' } });
    owned.push(card);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:12px';
    row.append(
      extra({ icon: symbols.mic, ariaLabel: 'Mute', variant: 'standard' }).element,
      extra({ icon: symbols.videocam, ariaLabel: 'Camera', variant: 'standard' }).element,
      button.element,
      extra({ icon: symbols.callEnd, ariaLabel: 'Leave call', variant: 'filled' }).element,
    );
    card.element.append(row);
    return { element: fit(card).element, destroy };
  }

  if (scene === 'stop-timer') {
    const card = createCard({
      variant: 'outlined',
      header: { title: 'Focus', subtitle: '12:48 remaining' },
      actions: { actions: [button.element], align: 'center' },
    });
    owned.push(card);
    return { element: fit(card).element, destroy };
  }

  const header = scene === 'favorite'
    ? { title: 'Riverside', subtitle: 'Italian · Open now', action: button.element }
    : scene === 'reservation-date'
      ? { title: 'Reservation', subtitle: 'Sat, 12 December', action: button.element }
      : { title: 'Albums', subtitle: 'Summer trip', action: button.element };
  const card = createCard({ variant: 'outlined', header });
  owned.push(card);
  return { element: fit(card).element, destroy };
}
