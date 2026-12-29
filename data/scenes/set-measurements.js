// Each row opens the fields that set its value, one at a time. The units convert both values, and Save says so.
function setMeasurements(app, signal) {
  const [pounds, kilograms, feet, inches, centimeters] = app.querySelectorAll('m-scroll-field');
  const parts = [...app.querySelectorAll('[data-part]')], save = app.querySelector('[data-save]');
  // A list keeps its row's controls in its root.
  const inRow = (name, selector) => {
    const list = app.querySelector(`[data-part="${name}"] > m-list`);
    return list.querySelector(selector) ?? list.shadowRoot.querySelector(selector);
  };
  // Kept in kilograms and centimeters: a change of units and back gives the same numbers.
  let metric = false, used = feet, weight = 138 * 0.45359237, height = 73 * 2.54;
  // A button's text itself is changed: one whose text is replaced while it is pressed is not clicked.
  const write = (button, text) => {
    const words = [...button.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());
    if (words.data === text) return false;
    words.data = text;
    return true;
  };
  const say = () => {
    const tall = Math.round(height / 2.54);
    const said = {
      units: metric ? 'Metric' : 'Imperial',
      weight: metric ? `${Math.round(weight)} kg` : `${Math.round(weight / 0.45359237)} lbs`,
      height: metric ? `${Math.round(height)} cm` : `${Math.floor(tall / 12)}' ${tall % 12}"`,
    };
    const changed = Object.entries(said).filter(([name, text]) => write(inRow(name, 'm-button'), text));
    if (changed.length) write(save, 'Save');
  };
  app.addEventListener('click', (event) => {
    const path = event.composedPath();
    // The keyboard types in a field the open row shows: the one used last, or its first.
    if (path.some((node) => node.dataset?.types !== undefined)) {
      const fields = [...app.querySelectorAll(`[data-shown] [data-unit="${metric ? 'metric' : 'imperial'}"] m-scroll-field`)];
      (fields.includes(used) ? used : fields[0]).mode = 'input';
    }
    const name = path.find((node) => node.dataset?.sets)?.dataset.sets;
    if (!name) return;
    for (const part of parts) {
      const shown = part.dataset.part === name && !part.hasAttribute('data-shown'), typing = inRow(part.dataset.part, '[data-types]');
      part.toggleAttribute('data-shown', shown);
      part.querySelector('.setting__fields').hidden = !shown;
      inRow(part.dataset.part, 'm-button').setAttribute('aria-expanded', shown);
      if (typing) typing.hidden = !shown;
    }
  }, { signal });
  const changes = new Map([
    [pounds, () => { weight = pounds.value * 0.45359237; }],
    [kilograms, () => { weight = kilograms.value; }],
    [feet, () => { height = (feet.value * 12 + inches.value) * 2.54; }],
    [inches, () => { height = (feet.value * 12 + inches.value) * 2.54; }],
    [centimeters, () => { height = centimeters.value; }],
  ]);
  for (const [field, change] of changes) {
    field.addEventListener('change', () => {
      used = field;
      change();
      say();
    }, { signal });
    field.addEventListener('focusin', () => { used = field; }, { signal });
  }
  app.querySelector('[data-units]').addEventListener('change', (event) => {
    metric = String(event.detail.value) === 'metric';
    for (const row of app.querySelectorAll('[data-unit]')) row.hidden = row.dataset.unit !== (metric ? 'metric' : 'imperial');
    const tall = Math.round(height / 2.54);
    for (const [field, value] of [[pounds, weight / 0.45359237], [kilograms, weight], [feet, Math.floor(tall / 12)], [inches, tall % 12], [centimeters, height]]) field.setValue(Math.round(value));
    say();
  }, { signal });
  save.addEventListener('click', () => write(save, 'Saved'), { signal });
}
