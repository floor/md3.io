// The slider card: <m-slider>.
import 'material/elements/css/slider';
import { defineSlider } from 'material/elements';
import { photoFilter } from '../../shared/photo-filter';

// A photo and its three adjustments: each slider's value, on the photo as it moves.
const editor = (visual: Element): (() => void) | void => {
  const photo = visual.querySelector<HTMLElement>('[data-edited]');
  if (!photo) return;
  const sliders = [...visual.querySelectorAll<HTMLElement & { value: number }>('m-slider')];
  const values = sliders.map(slider => Number(slider.getAttribute('value')));
  const show = () => { const [light, contrast, warmth] = values; photo.style.filter = photoFilter(light!, contrast!, warmth!); };
  const onInput = (event: Event) => {
    const index = sliders.indexOf(event.target as (typeof sliders)[number]);
    if (index < 0) return;
    values[index] = Number((event as CustomEvent<{ value: number }>).detail.value);
    show();
  };
  for (const slider of sliders) slider.addEventListener('input', onInput);
  show();
  return () => { for (const slider of sliders) slider.removeEventListener('input', onInput); };
};

export const define = (visual?: Element): void | (() => void) => {
  defineSlider();
  // A figure's scene may hold one.
  if (visual?.querySelector('m-card')) void import('./card').then(scene => scene.define());
  return visual ? editor(visual) : undefined;
};
