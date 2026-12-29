export const parts = { button: '[data-catalog-open]', sheet: 'm-side-sheet, m-bottom-sheet' };

// The bar's button opens the sheet, and closes it.
export function openSheet({ button, sheet }) {
  button.on('click', () => {
    if (sheet.isOpen()) sheet.close();
    else sheet.open();
  });
}
