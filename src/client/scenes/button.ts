// Button playground scenes. Each named scenario keeps the live button and puts
// it in the action the guidelines describe. Default, and any state that no
// longer matches a scenario, draws the button alone.
import createButton from 'material/components/button';
import createCard from 'material/components/card';
import createList from 'material/components/list';
import { components, type ComponentState } from '../../shared/components';
import { string } from '../../shared/content/types';
import { symbols } from '../../shared/icons';

type Destroyable = { element: HTMLElement; destroy(): void };
type SceneId = 'none' | 'save' | 'download' | 'secondary' | 'cancel' | 'favorite' | 'large';

/** Which scene the current controls still describe. The label is the scenario's own. */
export const buttonSceneId = (state: ComponentState): SceneId => {
  const label = string(state, 'text');
  const variant = string(state, 'variant');
  const icon = string(state, 'icon');
  const size = string(state, 'size');
  if (label === 'Save' && variant === 'filled' && icon === 'none') return 'save';
  if (label === 'Download' && icon === 'download' && size === 'l') return 'large';
  if (label === 'Download' && icon === 'download') return 'download';
  if (label === 'Next movie' && variant === 'outlined') return 'secondary';
  if (label === 'Cancel' && variant === 'text') return 'cancel';
  if (label === 'Favorite' && state.toggle === true) return 'favorite';
  return 'none';
};

const fit = (card: Destroyable, width = 'min(100%, 360px)') => { card.element.style.width = width; return card; };

export function createButtonScene(state: ComponentState, clicked: () => void, onSelected: (selected: boolean) => void, message: (text: string) => void): Destroyable {
  const button = createButton(components.button.config(state));
  button.on('click', clicked);
  button.on('change', ({ selected }) => onSelected(selected));
  const scene = buttonSceneId(state);
  if (scene === 'none') return button;

  const owned: Destroyable[] = [button];
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };
  const extra = (text: string, variant: 'filled' | 'outlined') => {
    const control = createButton({ text, variant });
    control.element.setAttribute('data-scene-context', '');
    owned.push(control);
    control.on('click', () => message(`${text} clicked`));
    return control;
  };

  if (scene === 'download' || scene === 'large') {
    const list = createList({
      ariaLabel: 'Episode',
      items: [{
        id: 'episode',
        headline: 'Ep. 15 · Adaptive layouts',
        supportingText: '41 min · 48 MB',
        leading: { type: 'icon', content: symbols.podcasts },
      }],
    });
    owned.push(list);
    const card = createCard({ variant: 'outlined', actions: { actions: [button.element], align: 'end' } });
    owned.push(card);
    card.element.insertBefore(list.element, card.element.firstChild);
    return { element: fit(card, 'min(100%, 420px)').element, destroy };
  }

  if (scene === 'favorite') {
    const card = createCard({
      variant: 'outlined',
      header: { title: 'Trail notes', subtitle: 'A weekend above the lake', action: button.element },
    });
    owned.push(card);
    return { element: fit(card).element, destroy };
  }

  const paired = scene === 'save'
    ? { title: 'Profile', subtitle: 'Alex Rivera', actions: [extra('Discard', 'outlined').element, button.element] }
    : scene === 'secondary'
      ? { title: 'Now showing', subtitle: 'The trail at dusk', actions: [extra('Play', 'filled').element, button.element] }
      : { title: 'Discard this draft?', subtitle: 'The note is not saved', actions: [button.element, extra('Keep', 'filled').element] };
  const card = createCard({
    variant: 'outlined',
    header: { title: paired.title, subtitle: paired.subtitle },
    actions: { actions: paired.actions, align: 'end' },
  });
  owned.push(card);
  return { element: fit(card).element, destroy };
}
