// Each slider's value, on the photo as it moves.
function editPhoto(app, signal) {
  const photo = app.querySelector('[data-edited]'), sliders = [...app.querySelectorAll('m-slider')];
  const values = sliders.map((slider) => slider.value);
  sliders.forEach((slider, index) => slider.addEventListener('input', (event) => {
    values[index] = event.detail.value;
    const [light, contrast, warmth] = values;
    photo.style.filter = `brightness(${1 + light / 200}) contrast(${1 + contrast / 200}) sepia(${warmth / 160}) saturate(${1 + warmth / 200})`;
  }, { signal }));
}
