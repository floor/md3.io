export const parts = { photo: '[data-edited]', sliders: 'm-slider*' };

// Each slider's value, on the photo as it moves.
export function editPhoto({ photo, sliders }) {
  const values = sliders.map((slider) => slider.getValue());
  sliders.forEach((slider, index) => slider.on('input', ({ value }) => {
    values[index] = value;
    const [light, contrast, warmth] = values;
    photo.style.filter = `brightness(${1 + light / 200}) contrast(${1 + contrast / 200}) sepia(${warmth / 160}) saturate(${1 + warmth / 200})`;
  }));
}
