// Loading indicator playground scenes: each named scenario wraps the live
// indicator in a small real context built from material components, while
// Default shows the indicator alone.
import { createAppBar } from 'material/components/top-app-bar';
import createButton from 'material/components/button';
import createCard from 'material/components/card';
import createIconButton from 'material/components/icon-button';
import createLoadingIndicator from 'material/components/loading-indicator';
import { components, type ComponentState } from '../../shared/components';
import { symbols } from '../../shared/icons';

type Destroyable = { destroy(): void };

export function createLoadingIndicatorScene(state: ComponentState, message: (text: string) => void): { element: HTMLElement; destroy: () => void } {
  const indicator = createLoadingIndicator(components['loading-indicator'].config(state));
  const scene = String(state.scene ?? 'none');
  if (scene === 'none') return indicator;

  const owned: Destroyable[] = [indicator];
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };

  if (scene === 'getting-ready') {
    const card = createCard({ variant: 'outlined' });
    owned.push(card);
    card.element.classList.add('indicator-scene', 'indicator-scene--ready');

    const row = document.createElement('div');
    row.className = 'indicator-scene__row';
    const copy = document.createElement('div');
    copy.className = 'indicator-scene__copy';
    const title = document.createElement('p');
    title.className = 'indicator-scene__title';
    title.textContent = 'Setting up your device';
    const note = document.createElement('p');
    note.className = 'indicator-scene__note';
    note.textContent = 'Getting your device ready…';
    copy.append(title, note);
    row.append(indicator.element, copy);

    const actions = document.createElement('div');
    actions.className = 'indicator-scene__actions';
    const cancel = createButton({ text: 'Cancel', variant: 'text' });
    owned.push(cancel);
    cancel.on('click', () => message('Setup cancelled'));
    actions.append(cancel.element);

    card.element.append(row, actions);
    return { element: card.element, destroy };
  }

  if (scene === 'loading-photos') {
    const card = createCard({ variant: 'outlined' });
    owned.push(card);
    card.element.classList.add('indicator-scene', 'indicator-scene--photos');

    const title = document.createElement('p');
    title.className = 'indicator-scene__title indicator-scene__title--pad';
    title.textContent = 'Photos';

    const gallery = document.createElement('div');
    gallery.className = 'indicator-scene__gallery';
    gallery.append(indicator.element);

    card.element.append(title, gallery);
    return { element: card.element, destroy };
  }

  // loading-the-page: a small app bar, the 24px indicator on the title row.
  const bar = createAppBar({ type: 'small', title: 'Trail guide' });
  owned.push(bar);
  const menu = createIconButton({ icon: symbols.menu, ariaLabel: 'Open navigation', variant: 'standard' });
  owned.push(menu);
  menu.on('click', () => message('Navigation clicked'));
  bar.addLeadingElement(menu.element);
  bar.addTrailingElement(indicator.element);

  const frame = document.createElement('div');
  frame.className = 'indicator-scene indicator-scene--page';
  frame.append(bar.element);
  return { element: frame, destroy };
}
