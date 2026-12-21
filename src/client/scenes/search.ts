// Search playground scene: wraps the Messages scenario in a compact Material
// inbox card (card, list, divider) whose threads filter live as the visitor
// types into the search bar, while Default stays bare.
import createCard from 'material/components/card';
import { createDivider } from 'material/components/divider';
import createList from 'material/components/list';
import createSearch from 'material/components/search';
import { components, type ComponentState } from '../../shared/components';
import { symbols } from '../../shared/icons';

type Destroyable = { destroy(): void };

export function createSearchScene(
  state: ComponentState,
  sync: (values: ComponentState) => void,
  message: (text: string) => void,
): { element: HTMLElement; destroy: () => void } {
  const control = createSearch(components.search.config(state));
  const queryListeners: ((q: string) => void)[] = [];
  control.on('input', () => {
    const val = control.getValue();
    sync({ value: val });
    for (const fn of queryListeners) fn(val);
  });
  control.on('clear', () => {
    sync({ value: '' });
    message('Search cleared');
    for (const fn of queryListeners) fn('');
  });
  control.on('expand', () => { sync({ initialState: 'view' }); message('Search expanded'); });
  control.on('collapse', () => { sync({ initialState: 'bar' }); message('Search collapsed'); });
  control.on('suggestionSelect', () => {
    const val = control.getValue();
    sync({ value: val });
    message(`Selected: ${val}`);
    for (const fn of queryListeners) fn(val);
  });
  control.on('submit', () => message(`Search: ${control.getValue()}`));

  if (String(state.searchSet ?? 'default') !== 'messages') return control;

  const owned: Destroyable[] = [control];
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };

  const card = createCard({ variant: 'outlined' });
  owned.push(card);
  card.element.classList.add('input-scene', 'input-scene--search');

  const barWrap = document.createElement('div');
  barWrap.className = 'input-scene__search';
  barWrap.append(control.element);

  const divider = createDivider({});
  const list = createList({
    ariaLabel: 'Recent messages',
    items: [
      { id: 'maya', headline: 'Maya Ortega', supportingText: 'Are we still on for Friday?', leading: { type: 'icon', content: symbols.chatBubble } },
      { id: 'samir', headline: 'Samir Patel', supportingText: 'Shared the updated color tokens', leading: { type: 'icon', content: symbols.chatBubble } },
    ],
  });
  owned.push(divider, list);

  const filterRows = (query: string) => {
    const q = query.trim().toLowerCase();
    for (const row of list.element.querySelectorAll<HTMLElement>('[role="listitem"], li')) {
      row.hidden = !!q && !(row.textContent ?? '').toLowerCase().includes(q);
    }
  };
  filterRows(control.getValue());
  queryListeners.push(filterRows);

  card.element.append(barWrap, divider.element, list.element);
  return { element: card.element, destroy };
}
