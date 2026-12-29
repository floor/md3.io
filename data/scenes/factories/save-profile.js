export const parts = { fields: 'm-text-field*', save: '[data-save]', snackbar: 'm-snackbar' };

// Save says so; a change after that can be saved again.
export function saveProfile({ fields, save, snackbar }) {
  save.on('click', () => {
    save.setText('Saved');
    snackbar.show();
  });
  for (const field of fields) field.on('input', () => save.setText('Save'));
}
