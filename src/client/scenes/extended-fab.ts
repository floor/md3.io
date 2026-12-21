// Extended FAB playground scene: wraps the Add to basket scenario in a compact
// product page card built from material components (card, chips) with the live
// extended FAB anchored at the bottom-right, while Default and other scenarios
// render the extended FAB alone.
import createCard from 'material/components/card';
import { createChips } from 'material/components/chips';
import createExtendedFab from 'material/components/extended-fab';
import { components, type ComponentState } from '../../shared/components';
import { symbols } from '../../shared/icons';

type Destroyable = { destroy(): void };

const EDITIONS: Record<string, string> = {
  '7-inch': '$18.00',
  '12-lp': '$34.00',
  'deluxe-2lp': '$48.00',
};

export function createExtendedFabScene(
  state: ComponentState,
  clicked: () => void,
  message: (text: string) => void,
): { element: HTMLElement; destroy: () => void } {
  const button = createExtendedFab(components['extended-fab'].config(state));
  if (state.collapsed) button.collapse();
  if (state.lowered) button.lower();
  button.on('click', clicked);

  if (String(state.scene ?? 'none') !== 'product') return button;

  const owned: Destroyable[] = [button];
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };

  const card = createCard({ variant: 'outlined' });
  owned.push(card);
  card.element.classList.add('fab-product-scene');

  const media = createCard({ variant: 'filled' });
  owned.push(media);
  media.element.classList.add('fab-product-scene__media');
  const icon = document.createElement('span');
  icon.className = 'fab-product-scene__icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = symbols.album;
  const mediaCaption = document.createElement('span');
  mediaCaption.className = 'fab-product-scene__media-caption';
  mediaCaption.textContent = '180g vinyl · Gatefold edition';
  media.element.append(icon, mediaCaption);

  const mediaWrap = document.createElement('div');
  mediaWrap.className = 'fab-product-scene__media-wrap';
  mediaWrap.append(media.element);

  const body = document.createElement('div');
  body.className = 'fab-product-scene__body';

  const head = document.createElement('div');
  head.className = 'fab-product-scene__head';
  const name = document.createElement('p');
  name.className = 'fab-product-scene__name';
  name.textContent = 'Midnight Sessions';
  const price = document.createElement('span');
  price.className = 'fab-product-scene__price';
  price.textContent = EDITIONS['12-lp']!;
  head.append(name, price);

  const sizeLabel = document.createElement('p');
  sizeLabel.className = 'fab-product-scene__label';
  sizeLabel.textContent = 'Size';

  const chips = createChips({
    multiSelect: false,
    chips: [
      { label: '7"', value: '7-inch', type: 'filter' },
      { label: '12" LP', value: '12-lp', type: 'filter', selected: true },
      { label: '2LP', value: 'deluxe-2lp', type: 'filter' },
    ],
  });
  owned.push(chips);
  chips.on('change', () => {
    const selected = chips.getSelectedValues()[0];
    if (selected && EDITIONS[selected]) {
      price.textContent = EDITIONS[selected]!;
      message(`Selected ${selected} (${EDITIONS[selected]})`);
    }
  });

  body.append(head, sizeLabel, chips.element);

  const fabSlot = document.createElement('div');
  fabSlot.className = 'fab-product-scene__fab';
  fabSlot.append(button.element);

  card.element.append(mediaWrap, body, fabSlot);
  return { element: card.element, destroy };
}
