export const parts = { settings: 'm-list', dialog: 'm-dialog', choices: 'm-dialog m-radios' };

// The row opens the dialog; its choice goes back to the row.
export function openDialog({ settings, dialog, choices }) {
  const row = settings.getAllItems().find((item) => item.opensDialog);
  settings.on('select', (event) => {
    // A row acts, and is not kept chosen.
    event.preventDefault();
    if (event.item === row) dialog.open();
  });
  dialog.getFooterElement().lastElementChild.addEventListener('click', () => {
    if (!choices.getSelected()) return;
    row.supportingText = choices.getSelected().label;
    settings.refresh();
  });
}
