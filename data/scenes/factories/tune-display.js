export const parts = { app: '', sliders: 'm-slider*', sample: '[data-sample]', values: '[data-value]*' };

// Each value on the screen as it moves: its light, its text and its warmth.
export function tuneDisplay({ app, sliders, sample, values }) {
  const sizes = ['Small', 'Default', 'Large', 'Larger', 'Largest'];
  for (const slider of sliders) {
    slider.on('input', () => {
      const [light, size, warmth] = sliders.map((one) => one.getValue());
      app.style.filter = `brightness(${0.4 + light / 133}) sepia(${warmth / 160})`;
      sample.style.fontSize = `${14 + size * 2}px`;
      [`${light}%`, sizes[size], warmth ? `${warmth}%` : 'Off'].forEach((text, at) => { values[at].textContent = text; });
    });
  }
}
