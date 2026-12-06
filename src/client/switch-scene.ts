// Switch playground scenes: each named scenario wraps the live switch in a small
// real context built from material components (card, list, divider, text-field, button),
// while Default renders the bare switch.
import createButton from 'material/components/button';
import createCard from 'material/components/card';
import { createDivider } from 'material/components/divider';
import createList from 'material/components/list';
import createSwitch from 'material/components/switch';
import createTextField from 'material/components/text-field';
import { components, type ComponentState } from '../shared/components';
import { symbols } from '../shared/icons';

type Destroyable = { destroy(): void };

const iconEl = (svg: string) => {
  const span = document.createElement('span');
  span.className = 'scene-card__icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = svg;
  return span;
};

const header = (svg: string, title: string, subtitle: string) => {
  const row = document.createElement('div');
  row.className = 'scene-card__head';
  const titles = document.createElement('div');
  titles.className = 'scene-card__titles';
  const h = document.createElement('p');
  h.className = 'scene-card__title';
  h.textContent = title;
  const sub = document.createElement('p');
  sub.className = 'scene-card__subtitle';
  sub.textContent = subtitle;
  titles.append(h, sub);
  row.append(iconEl(svg), titles);
  return { row, sub };
};

export function createSwitchScene(
  state: ComponentState,
  sync: (values: ComponentState) => void,
  message: (text: string) => void,
): { element: HTMLElement; destroy: () => void } {
  const control = createSwitch(components.switch.config(state));
  const listeners: (() => void)[] = [];
  control.on('change', () => {
    sync({ checked: control.isChecked() });
    message(control.isChecked() ? 'Switch on' : 'Switch off');
    for (const fn of listeners) fn();
  });

  const scene = String(state.scene ?? 'none');
  if (scene === 'none') return control;

  const owned: Destroyable[] = [control];
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };

  const switchRow = document.createElement('div');
  switchRow.className = 'scene-card__control';
  switchRow.append(control.element);

  if (scene === 'play-over-notifications') {
    const card = createCard({ variant: 'outlined' });
    owned.push(card);
    card.element.classList.add('scene-card', 'scene-card--switch');

    const { row } = header(symbols.volumeUp, 'Audio playback', 'Podcasts & music');
    const div1 = createDivider({});
    const div2 = createDivider({});
    const list = createList({
      ariaLabel: 'Related audio settings',
      items: [{ id: 'eq', headline: 'Equalizer', supportingText: 'Balanced', leading: { type: 'icon', content: symbols.musicNote } }],
    });
    owned.push(div1, div2, list);

    card.element.append(row, div1.element, switchRow, div2.element, list.element);
    return { element: card.element, destroy };
  }

  if (scene === 'camera-access') {
    const card = createCard({ variant: 'outlined' });
    owned.push(card);
    card.element.classList.add('scene-card', 'scene-card--switch');

    const statusText = () => control.isChecked() ? 'Allowed · Camera ready' : 'Blocked for this app';
    const { row, sub } = header(symbols.videocam, 'App permissions', statusText());
    listeners.push(() => { sub.textContent = statusText(); });

    const divider = createDivider({});
    owned.push(divider);

    card.element.append(row, divider.element, switchRow);
    return { element: card.element, destroy };
  }

  if (scene === 'show-password') {
    const card = createCard({ variant: 'outlined' });
    owned.push(card);
    card.element.classList.add('scene-card', 'scene-card--switch');

    const { row } = header(symbols.person, 'Sign in', 'Continue to your account');
    const field = createTextField({
      variant: 'outlined',
      label: 'Password',
      type: control.isChecked() ? 'text' : 'password',
      value: 'm3-expressive',
    });
    owned.push(field);
    const fieldWrap = document.createElement('div');
    fieldWrap.className = 'scene-card__field';
    fieldWrap.append(field.element);
    listeners.push(() => {
      const input = field.element.querySelector('input');
      if (input) input.type = control.isChecked() ? 'text' : 'password';
    });

    const actions = document.createElement('div');
    actions.className = 'scene-card__actions';
    const signIn = createButton({ text: 'Sign in', variant: 'filled' });
    owned.push(signIn);
    signIn.on('click', () => message('Sign in clicked'));
    actions.append(signIn.element);

    card.element.append(row, fieldWrap, switchRow, actions);
    return { element: card.element, destroy };
  }

  // airplane-mode
  const card = createCard({ variant: 'outlined' });
  owned.push(card);
  card.element.classList.add('scene-card', 'scene-card--switch');

  const statusText = () => control.isChecked() ? 'Offline · Wireless radios off' : 'Connected · Wi-Fi';
  const { row, sub } = header(symbols.flight, 'Network & internet', statusText());
  const div1 = createDivider({});
  const div2 = createDivider({});
  const list = createList({
    ariaLabel: 'Wireless radios',
    items: [
      { id: 'wifi', headline: 'Wi-Fi', supportingText: control.isChecked() ? 'Off in airplane mode' : 'Studio 5G', leading: { type: 'icon', content: symbols.wifi } },
      { id: 'bt', headline: 'Bluetooth', supportingText: control.isChecked() ? 'Off in airplane mode' : 'Ready to pair', leading: { type: 'icon', content: symbols.bluetooth } },
    ],
  });
  owned.push(div1, div2, list);
  listeners.push(() => {
    sub.textContent = statusText();
    const notes = list.element.querySelectorAll('.mtrl-list-item-supporting-text');
    if (notes[0]) notes[0].textContent = control.isChecked() ? 'Off in airplane mode' : 'Studio 5G';
    if (notes[1]) notes[1].textContent = control.isChecked() ? 'Off in airplane mode' : 'Ready to pair';
  });

  card.element.append(row, div1.element, switchRow, div2.element, list.element);
  return { element: card.element, destroy };
}
