export const parts = { people: '[data-sheet-people]', send: '[data-sheet-send]', closing: '[data-sheet-close]*', sheet: 'm-bottom-sheet' };

// The button counts the people chosen; it and the actions close the sheet.
export function sharePhoto({ people, send, closing, sheet }) {
  people.on('change', () => {
    const count = people.getSelectedValues().length;
    send.setText(count ? `Send to ${count}` : 'Send');
    if (count) send.enable();
    else send.disable();
  });
  for (const button of closing) button.on('click', () => sheet.close());
}
