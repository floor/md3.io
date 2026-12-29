// Each value on the screen as it moves: its light, its text and its warmth.
export function tuneDisplay(app, signal) {
  const sample = app.querySelector('[data-sample]'), values = [...app.querySelectorAll('[data-value]')];
  const now = [80, 1, 0], sizes = ['Small', 'Default', 'Large', 'Larger', 'Largest'];
  [...app.querySelectorAll('m-slider')].forEach((slider, index) => slider.addEventListener('input', (event) => {
    now[index] = Number(event.detail.value);
    const [light, size, warmth] = now;
    app.style.filter = `brightness(${0.4 + light / 133}) sepia(${warmth / 160})`;
    sample.style.fontSize = `${14 + size * 2}px`;
    [`${light}%`, sizes[size], warmth ? `${warmth}%` : 'Off'].forEach((text, at) => { values[at].textContent = text; });
  }, { signal }));
}
