// Segmented button playground scenes. Each named scenario keeps the live control
// and shows the choice it makes. Default draws the control alone.
import createCard from 'material/components/card';
import createList from 'material/components/list';
import createSegmentedButton from 'material/components/segmented-button';
import { components, type ComponentState } from '../../shared/components';
import { string } from '../../shared/content/types';

type Destroyable = { element: HTMLElement; destroy(): void };
type SceneId = 'none' | 'places' | 'beverage-size' | 'price-filter';

/** Which scene the current controls still describe. The segment set is the scenario's own. */
export const segmentedSceneId = (state: ComponentState): SceneId => {
  const segments = string(state, 'segments');
  const selection = string(state, 'selection');
  if (segments === 'places' && selection === 'single') return 'places';
  if (segments === 'sizes' && selection === 'single') return 'beverage-size';
  if (segments === 'price' && selection === 'multi') return 'price-filter';
  return 'none';
};

const fit = (card: Destroyable) => {
  card.element.style.boxSizing = 'border-box';
  card.element.style.width = 'min(100%, 360px)';
  card.element.style.maxWidth = '100%';
  card.element.style.minWidth = '0';
  return card;
};
/** Each segment stays as wide as its label, so a narrow card does not ellipsize it. */
const contain = (control: HTMLElement) => {
  control.style.boxSizing = 'border-box';
  control.style.gridAutoColumns = 'max-content';
  control.style.maxWidth = '100%';
};

export function createSegmentedScene(state: ComponentState, message: (text: string) => void): Destroyable {
  const segmented = createSegmentedButton(components['segmented-button'].config(state));
  const scene = segmentedSceneId(state);
  const report = (event: { value: string[]; selected: { element: HTMLElement; value: string }[] }) => {
    message(event.value.length ? `Selected: ${event.selected.map(segment => segment.element.textContent?.trim() || segment.value).join(', ')}` : 'Selection cleared');
    return event.selected.map(segment => segment.value);
  };
  if (scene === 'none') {
    segmented.on('change', event => { report(event); });
    return segmented;
  }

  if (scene === 'places') {
    const list = createList({
      ariaLabel: 'Places',
      items: [
        { id: 'a', headline: 'Riverside', supportingText: 'Italian · Open now' },
        { id: 'b', headline: 'Harbor grill', supportingText: 'Seafood · 0.4 km' },
      ],
    });
    contain(segmented.element);
    list.element.style.maxWidth = '100%';
    list.element.style.minWidth = '0';
    const card = createCard({
      variant: 'outlined',
      header: { title: 'Places', subtitle: 'Near you' },
      content: { children: [segmented.element, list.element] },
    });
    segmented.on('change', event => {
      const bars = report(event).includes('bars');
      const headlines = [...list.element.querySelectorAll<HTMLElement>('[class*="headline"]')];
      const notes = [...list.element.querySelectorAll<HTMLElement>('[class*="supporting"]')];
      const rows = bars
        ? [['The oak room', 'Wine bar · Open now'], ['Last light', 'Cocktails · 0.2 km']]
        : [['Riverside', 'Italian · Open now'], ['Harbor grill', 'Seafood · 0.4 km']];
      rows.forEach(([headline, note], index) => {
        const title = headlines[index];
        const supporting = notes[index];
        if (title) title.textContent = headline;
        if (supporting) supporting.textContent = note;
      });
    });
    return { element: fit(card).element, destroy: () => { card.destroy(); list.destroy(); segmented.destroy(); } };
  }

  if (scene === 'beverage-size') {
    contain(segmented.element);
    const card = createCard({
      variant: 'outlined',
      header: { title: 'Iced tea', subtitle: 'Medium · 16 oz' },
      content: { children: [segmented.element] },
    });
    segmented.on('change', event => {
      const value = report(event)[0];
      const subtitle = card.element.querySelector<HTMLElement>('[class*="subtitle"]');
      const line = value === 'small' ? 'Small · 12 oz' : value === 'large' ? 'Large · 20 oz' : 'Medium · 16 oz';
      if (subtitle) subtitle.textContent = line;
    });
    return { element: fit(card).element, destroy: () => { card.destroy(); segmented.destroy(); } };
  }

  contain(segmented.element);
  const card = createCard({
    variant: 'outlined',
    header: { title: 'Restaurants', subtitle: '$$ and $$$' },
    content: { children: [segmented.element] },
  });
  segmented.on('change', event => {
    const values = report(event);
    const marks = ['$', '$$', '$$$', '$$$$'];
    const subtitle = card.element.querySelector<HTMLElement>('[class*="subtitle"]');
    if (subtitle) subtitle.textContent = values.length ? values.map(value => marks[Number(value) - 1] ?? value).join(' and ') : 'Any price';
  });
  return { element: fit(card).element, destroy: () => { card.destroy(); segmented.destroy(); } };
}
