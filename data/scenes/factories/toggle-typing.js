export const parts = { button: '[data-scroll-mode-toggle]', field: 'm-scroll-field' };

// The button changes the field from scrolling to typing, and back.
export function toggleTyping({ button, field }) {
  button.on('click', () => field.toggleMode());
}
