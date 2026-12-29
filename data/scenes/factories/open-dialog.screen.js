export const parts = { button: '[data-opens-dialog]', dialog: 'm-dialog' };

// The button opens the dialog, which its own button closes.
export function openDialog({ button, dialog }) {
  button.on('click', () => dialog.open());
}
