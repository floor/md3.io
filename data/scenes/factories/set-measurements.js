export const parts = { parts: '[data-part]*', values: '[data-sets]*', typing: '[data-types]*', units: '[data-units]', rows: '[data-unit]*', fields: 'm-scroll-field*', save: '[data-save]' };

// Each row opens the fields that set its value, one at a time. The units convert both values, and Save says so.
export function setMeasurements({ parts, values, typing, units, rows, fields, save }) {
  const [pounds, kilograms, feet, inches, centimeters] = fields;
  // Kept in kilograms and centimeters: a change of units and back gives the same numbers.
  let metric = false, used = feet, weight = 138 * 0.45359237, height = 73 * 2.54;
  const write = (button, text) => {
    if (button.getText() === text) return false;
    button.setText(text);
    return true;
  };
  const say = () => {
    const tall = Math.round(height / 2.54);
    const said = [
      metric ? 'Metric' : 'Imperial',
      metric ? `${Math.round(weight)} kg` : `${Math.round(weight / 0.45359237)} lbs`,
      metric ? `${Math.round(height)} cm` : `${Math.floor(tall / 12)}' ${tall % 12}"`,
    ];
    if (said.filter((text, index) => write(values[index], text)).length) write(save, 'Save');
  };
  values.forEach((value, at) => value.on('click', () => {
    parts.forEach((part, index) => {
      const shown = index === at && !part.hasAttribute('data-shown');
      part.toggleAttribute('data-shown', shown);
      part.querySelector('.setting__fields').hidden = !shown;
      values[index].element.setAttribute('aria-expanded', shown);
      // The units, first, have no value to type.
      if (index) typing[index - 1].hidden = !shown;
    });
  }));
  // The keyboard types in a field the open row shows: the one used last, or its first.
  const shownBy = { weight: () => [metric ? kilograms : pounds], height: () => (metric ? [centimeters] : [feet, inches]) };
  typing.forEach((button, index) => button.addEventListener('click', () => {
    const shown = Object.values(shownBy)[index]();
    (shown.includes(used) ? used : shown[0]).setMode('input');
  }));
  const changes = [
    () => { weight = pounds.getValue() * 0.45359237; },
    () => { weight = kilograms.getValue(); },
    () => { height = (feet.getValue() * 12 + inches.getValue()) * 2.54; },
    () => { height = (feet.getValue() * 12 + inches.getValue()) * 2.54; },
    () => { height = centimeters.getValue(); },
  ];
  fields.forEach((field, index) => {
    field.on('change', () => {
      used = field;
      changes[index]();
      say();
    });
    field.element.addEventListener('focusin', () => { used = field; });
  });
  units.on('change', ({ value }) => {
    metric = String(value) === 'metric';
    for (const row of rows) row.hidden = row.dataset.unit !== (metric ? 'metric' : 'imperial');
    const tall = Math.round(height / 2.54);
    [weight / 0.45359237, weight, Math.floor(tall / 12), tall % 12, height].forEach((amount, index) => fields[index].setValue(Math.round(amount)));
    say();
  });
  save.on('click', () => write(save, 'Saved'));
}
