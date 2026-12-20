// Text field playground scenes: each named scenario wraps the live text field
// in a compact Material card (card, button, list, divider) while preserving its
// trailing clear/password behaviour and keeping Default bare.
import createButton from 'material/components/button';
import createCard from 'material/components/card';
import { createDivider } from 'material/components/divider';
import createList from 'material/components/list';
import createTextField from 'material/components/text-field';
import { components, type ComponentState } from '../../shared/components';
import { trailingBehaviour } from '../../shared/content/text-field';
import { symbols } from '../../shared/icons';

type Destroyable = { destroy(): void };

const iconEl = (svg: string) => {
  const span = document.createElement('span');
  span.className = 'input-scene__icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = svg;
  return span;
};

const header = (svg: string, title: string, subtitle: string) => {
  const row = document.createElement('div');
  row.className = 'input-scene__head';
  const titles = document.createElement('div');
  titles.className = 'input-scene__titles';
  const h = document.createElement('p');
  h.className = 'input-scene__title';
  h.textContent = title;
  const sub = document.createElement('p');
  sub.className = 'input-scene__subtitle';
  sub.textContent = subtitle;
  titles.append(h, sub);
  row.append(iconEl(svg), titles);
  return row;
};

export function createTextFieldScene(
  state: ComponentState,
  sync: (values: ComponentState) => void,
  message: (text: string) => void,
): { element: HTMLElement; destroy: () => void } {
  const config = components['text-field'].config(state);
  const control = createTextField(config);
  if (!String(state.label).trim()) control.input.setAttribute('aria-label', 'Text field');
  const inputListeners: ((value: string) => void)[] = [];
  control.input.addEventListener('input', () => {
    const val = control.getValue();
    sync({ value: val });
    message('Text updated');
    for (const fn of inputListeners) fn(val);
  });

  const behaviour = config.trailingIconLabel ? trailingBehaviour(state) : undefined;
  if (behaviour === 'clear') {
    const reflect = () => { if (control.trailingIcon) control.trailingIcon.style.display = control.getValue() ? '' : 'none'; };
    control.input.addEventListener('input', reflect);
    reflect();
    control.on('trailing', () => {
      control.setValue('');
      reflect();
      sync({ value: '' });
      message('Text cleared');
      for (const fn of inputListeners) fn('');
    });
  }
  if (behaviour === 'show-password') {
    control.on('trailing', () => {
      const input = control.input;
      if (!(input instanceof HTMLInputElement)) return;
      const shown = input.type === 'text';
      input.type = shown ? 'password' : 'text';
      control.setTrailingIcon(shown ? symbols.visibility : symbols.visibilityOff, shown ? 'Show password' : 'Hide password');
      message(shown ? 'Password hidden' : 'Password shown');
    });
  }

  const scene = String(state.scene ?? 'none');
  if (scene === 'none') return control;

  const owned: Destroyable[] = [control];
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };

  const card = createCard({ variant: 'outlined' });
  owned.push(card);
  card.element.classList.add('input-scene', 'input-scene--text-field');

  const fieldWrap = document.createElement('div');
  fieldWrap.className = 'input-scene__field';
  fieldWrap.append(control.element);

  if (scene === 'amount') {
    const actions = document.createElement('div');
    actions.className = 'input-scene__actions';
    const send = createButton({ text: 'Continue', variant: 'filled' });
    owned.push(send);
    send.on('click', () => message('Transfer continued'));
    actions.append(send.element);
    card.element.append(header(symbols.payments, 'Send money', 'Checking ••4218'), fieldWrap, actions);
    return { element: card.element, destroy };
  }

  if (scene === 'password') {
    const actions = document.createElement('div');
    actions.className = 'input-scene__actions';
    const signIn = createButton({ text: 'Sign in', variant: 'filled' });
    owned.push(signIn);
    signIn.on('click', () => message('Sign in clicked'));
    actions.append(signIn.element);
    card.element.append(header(symbols.person, 'Sign in', 'maya@studio.io'), fieldWrap, actions);
    return { element: card.element, destroy };
  }

  if (scene === 'email') {
    const actions = document.createElement('div');
    actions.className = 'input-scene__actions';
    const subscribe = createButton({ text: 'Subscribe', variant: 'filled' });
    owned.push(subscribe);
    subscribe.on('click', () => message('Subscribe clicked'));
    actions.append(subscribe.element);
    card.element.append(header(symbols.mail, 'Release notes', 'Weekly summary by email'), fieldWrap, actions);
    return { element: card.element, destroy };
  }

  if (scene === 'search') {
    const divider = createDivider({});
    const list = createList({
      ariaLabel: 'Matching trails',
      items: [
        { id: 'mist', headline: 'Mist Trail', supportingText: '5.4 mi · Yosemite Valley', leading: { type: 'icon', content: symbols.landscape } },
        { id: 'pine', headline: 'Pine Ridge', supportingText: '3.8 mi · Marin Headlands', leading: { type: 'icon', content: symbols.forest } },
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
    inputListeners.push(filterRows);

    card.element.append(header(symbols.explore, 'Find a trail', 'Filter by name or park'), fieldWrap, divider.element, list.element);
    return { element: card.element, destroy };
  }

  // message
  const actions = document.createElement('div');
  actions.className = 'input-scene__actions';
  const send = createButton({ text: 'Send', variant: 'filled', icon: symbols.send });
  owned.push(send);
  send.on('click', () => message('Message sent'));
  actions.append(send.element);
  card.element.append(header(symbols.chat, 'New message', 'To: Design team'), fieldWrap, actions);
  return { element: card.element, destroy };
}
