export const parts = { fields: 'm-scroll-field*', button: '[data-type-value]' };

// The button lets the field used last take a typed value.
export function typeValue({ fields, button }) {
  let used = fields[0];
  for (const field of fields) for (const event of ['pointerdown', 'focusin']) field.element.addEventListener(event, () => { used = field; });
  button.on('click', () => {
    used.setMode('input');
    used.focus();
  });
}
