// App bar playground scenes: each named context wraps the live top app bar in a
// compact Material screen card (card, list, divider), while Default stays pinned
// bare at the top of the preview stage.
import createButton from 'material/components/button';
import createCard from 'material/components/card';
import { createDivider } from 'material/components/divider';
import createIconButton from 'material/components/icon-button';
import createList from 'material/components/list';
import { createAppBar } from 'material/components/top-app-bar';
import { components, type ComponentState } from '../../shared/components';
import { appBarContent, appBarImage } from '../../shared/content/app-bar';
import { symbols } from '../../shared/icons';

type Destroyable = { destroy(): void };

const iconEl = (svg: string) => {
  const span = document.createElement('span');
  span.className = 'nav-scene__icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = svg;
  return span;
};

export function createAppBarScene(
  state: ComponentState,
  message: (text: string) => void,
): { element: HTMLElement; destroy: () => void } {
  const image = appBarImage(state);
  const control = createAppBar({
    ...components['app-bar'].config(state),
    ...(image ? { image: Object.assign(document.createElement('img'), image) } : {}),
  });
  const content = appBarContent(state);
  const owned: Destroyable[] = [control];
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };

  for (const config of content.actions) {
    const button = createIconButton(config);
    owned.push(button);
    control.addTrailingElement(button.element);
    button.on('click', () => message(`${button.element.getAttribute('aria-label')} clicked`));
  }
  if (content.trailingButton) {
    const trailing = createButton(content.trailingButton);
    owned.push(trailing);
    control.addTrailingElement(trailing.element);
    trailing.on('click', () => message(`${content.trailingButton!.text} clicked`));
  }
  if (content.leading) {
    const navigation = createIconButton(content.leading);
    owned.push(navigation);
    navigation.on('click', () => message('Navigation clicked'));
    control.addLeadingElement(navigation.element);
  }
  control.setScrollState(content.scrolled === true);

  const context = String(state.context ?? 'default');
  if (context === 'default') return { element: control.element, destroy };

  const card = createCard({ variant: 'outlined' });
  owned.push(card);
  card.element.classList.add('nav-scene', 'nav-scene--app-bar');
  card.element.append(control.element);

  if (context === 'trail-guide') {
    const divider = createDivider({});
    const list = createList({
      ariaLabel: 'Hiking trails',
      items: [
        { id: 'mist', headline: '1. Mist Trail · 5.4 mi', supportingText: 'Moderate · Yosemite Valley', leading: { type: 'icon', content: symbols.landscape } },
        { id: 'angels', headline: '2. Angels Landing · 5.0 mi', supportingText: 'Strenuous · Zion Canyon', leading: { type: 'icon', content: symbols.forest } },
      ],
    });
    owned.push(divider, list);
    card.element.append(divider.element, list.element);
    return { element: card.element, destroy };
  }

  if (context === 'article-review') {
    const divider = createDivider({});
    const meta = document.createElement('p');
    meta.className = 'nav-scene__meta';
    meta.textContent = 'Updated Oct 2026 · 12 omakase & neighborhood counters';
    const list = createList({
      ariaLabel: 'Featured spots',
      items: [
        { id: 'sushi-gen', headline: 'Sushi Gen · Little Tokyo', supportingText: '4.8 · Counter seating & lunch specials', leading: { type: 'icon', content: symbols.restaurant } },
      ],
    });
    owned.push(divider, list);
    card.element.append(divider.element, meta, list.element);
    return { element: card.element, destroy };
  }

  if (context === 'media-attachment') {
    const media = createCard({ variant: 'filled' });
    owned.push(media);
    media.element.classList.add('nav-scene__media');
    const name = document.createElement('p');
    name.className = 'nav-scene__media-name';
    name.textContent = 'coastline-sunset.png';
    const info = document.createElement('p');
    info.className = 'nav-scene__meta';
    info.textContent = '7.2 MB · 2400 × 1600 · PNG';
    media.element.append(iconEl(symbols.photoLibrary), name, info);

    const wrap = document.createElement('div');
    wrap.className = 'nav-scene__media-wrap';
    wrap.append(media.element);
    card.element.append(wrap);
    return { element: card.element, destroy };
  }

  // article-reader
  const body = document.createElement('div');
  body.className = 'nav-scene__article';
  const p1 = document.createElement('p');
  p1.textContent = 'Adaptive color roles keep light and dark themes legible across surfaces without manual per-screen overrides.';
  const p2 = document.createElement('p');
  p2.textContent = 'When a reader scrolls past the header, the app bar adopts a subtle container tone to separate navigation from body text.';
  body.append(p1, p2);
  card.element.append(body);
  return { element: card.element, destroy };
}
