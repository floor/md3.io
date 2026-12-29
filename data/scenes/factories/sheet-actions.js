export const parts = { actions: '[data-sheet-actions]', sheet: 'm-bottom-sheet' };

// An action closes the sheet, and leaves no row chosen for the next time.
export function sheetActions({ actions, sheet }) {
  actions.on('select', (event) => {
    event.preventDefault();
    sheet.close();
  });
}
