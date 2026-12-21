// Slider playground scenes: each named scenario wraps the live slider in a small
// real context built from material components (card, button, icon-button, divider),
// while Default renders the bare slider.
import createButton from 'material/components/button';
import createCard from 'material/components/card';
import { createDivider } from 'material/components/divider';
import createIconButton from 'material/components/icon-button';
import createSlider from 'material/components/slider';
import { components, type ComponentState } from '../../shared/components';
import { symbols } from '../../shared/icons';

type Destroyable = { destroy(): void };

const iconEl = (svg: string) => {
  const span = document.createElement('span');
  span.className = 'scene-card__icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = svg;
  return span;
};

const header = (svg: string, title: string, subtitle?: string) => {
  const row = document.createElement('div');
  row.className = 'scene-card__head';
  const titles = document.createElement('div');
  titles.className = 'scene-card__titles';
  const h = document.createElement('p');
  h.className = 'scene-card__title';
  h.textContent = title;
  titles.append(h);
  let sub: HTMLParagraphElement | null = null;
  if (subtitle) {
    sub = document.createElement('p');
    sub.className = 'scene-card__subtitle';
    sub.textContent = subtitle;
    titles.append(sub);
  }
  row.append(iconEl(svg), titles);
  return { row, sub };
};

export function createSliderScene(
  state: ComponentState,
  sync: (values: ComponentState) => void,
  message: (text: string) => void,
): { element: HTMLElement; destroy: () => void } {
  const control = createSlider(components.slider.config(state));
  if (state.orientation === 'vertical') control.element.style.height = '240px';
  const listeners: ((value: number, second: number | null) => void)[] = [];
  control.on('input', () => {
    const value = control.getValue();
    const second = control.getSecondValue();
    // The value control is 0-100; a centred slider is shifted onto -50..50.
    const offset = state.configuration === 'centered' ? 50 : 0;
    sync({ value: String(value + offset), ...(second !== null ? { secondValue: String(second) } : {}) });
    message(second === null ? `Value: ${value}` : `Range: ${value}–${second}`);
    for (const fn of listeners) fn(value, second);
  });

  const scene = String(state.scene ?? 'none');
  if (scene === 'none') return control;

  const owned: Destroyable[] = [control];
  const destroy = () => { for (let i = owned.length - 1; i >= 0; i--) owned[i]!.destroy(); };

  const sliderWrap = document.createElement('div');
  sliderWrap.className = 'scene-card__slider';
  sliderWrap.append(control.element);

  if (scene === 'call-volume') {
    const card = createCard({ variant: 'filled' });
    owned.push(card);
    card.element.classList.add('scene-card', 'scene-card--slider');

    const { row } = header(symbols.volumeUp, 'Call audio', 'Speakerphone');
    const readout = document.createElement('span');
    readout.className = 'scene-card__readout';
    const format = (v: number) => (v <= 0 ? 'Muted' : `${v}%`);
    readout.textContent = format(control.getValue());

    const mute = createIconButton({ icon: symbols.volumeOff, ariaLabel: 'Mute call', variant: 'standard' });
    owned.push(mute);
    mute.on('click', () => message('Mute toggled'));
    row.append(readout, mute.element);
    listeners.push(v => { readout.textContent = format(v); });

    card.element.append(row, sliderWrap);
    return { element: card.element, destroy };
  }

  if (scene === 'font-size') {
    const card = createCard({ variant: 'outlined' });
    owned.push(card);
    card.element.classList.add('scene-card', 'scene-card--slider');

    const pxOf = (v: number) => Math.round(12 + (v / 100) * 12);
    const { row } = header(symbols.article, 'Reading size', 'Article body');
    const readout = document.createElement('span');
    readout.className = 'scene-card__readout';
    readout.textContent = `${pxOf(control.getValue())}px`;
    row.append(readout);

    const sample = document.createElement('p');
    sample.className = 'scene-card__sample';
    sample.textContent = 'Good typography keeps long articles comfortable to read at any distance.';
    sample.style.fontSize = `${pxOf(control.getValue())}px`;
    listeners.push(v => {
      const px = pxOf(v);
      readout.textContent = `${px}px`;
      sample.style.fontSize = `${px}px`;
    });

    const divider = createDivider({});
    owned.push(divider);

    card.element.append(row, sample, divider.element, sliderWrap);
    return { element: card.element, destroy };
  }

  if (scene === 'price-budget') {
    const card = createCard({ variant: 'outlined' });
    owned.push(card);
    card.element.classList.add('scene-card', 'scene-card--slider');

    const { row } = header(symbols.shoppingCart, 'Price budget', 'Search filter');
    const readout = document.createElement('span');
    readout.className = 'scene-card__readout';
    const format = (a: number, b: number | null) => (b === null ? `$${a}` : `$${a} – $${b}`);
    readout.textContent = format(control.getValue(), control.getSecondValue());
    row.append(readout);
    listeners.push((a, b) => { readout.textContent = format(a, b); });

    const actions = document.createElement('div');
    actions.className = 'scene-card__actions';
    const reset = createButton({ text: 'Reset', variant: 'text' });
    const apply = createButton({ text: 'Apply', variant: 'filled' });
    owned.push(reset, apply);
    reset.on('click', () => message('Filter reset'));
    apply.on('click', () => message(`Applied ${readout.textContent}`));
    actions.append(reset.element, apply.element);

    card.element.append(row, sliderWrap, actions);
    return { element: card.element, destroy };
  }

  // living-room-climate
  const card = createCard({ variant: 'filled' });
  owned.push(card);
  card.element.classList.add('scene-card', 'scene-card--slider');

  const { row } = header(symbols.home, 'Living Room', 'Heating · Target');
  const temp = document.createElement('span');
  temp.className = 'scene-card__temp';
  temp.textContent = `${control.getValue()}°F`;
  row.append(temp);
  listeners.push(v => { temp.textContent = `${v}°F`; });

  const note = document.createElement('p');
  note.className = 'scene-card__note';
  note.textContent = 'Eco schedule active until 10:00 PM';

  card.element.append(row, sliderWrap, note);
  return { element: card.element, destroy };
}
