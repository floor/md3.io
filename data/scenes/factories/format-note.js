export const parts = { note: '[data-note]', toolbar: 'm-toolbar', buttons: 'm-toolbar m-icon-button*' };

// The toolbar formats the selected text, or what is typed next, and shows the format at the cursor.
export function formatNote({ note, toolbar, buttons }) {
  const [bold, italic, underline, color, undo] = buttons;
  const formats = new Map([[bold, 'bold'], [italic, 'italic'], [underline, 'underline']]);
  const primary = () => getComputedStyle(note).getPropertyValue('--mtrl-sys-color-primary').trim();
  const show = () => {
    for (const [button, format] of formats) {
      if (document.queryCommandState(format)) button.select();
      else button.deselect();
    }
  };
  // A press on the toolbar leaves the note its selection.
  toolbar.element.addEventListener('mousedown', (event) => event.preventDefault());
  for (const button of buttons) button.on('click', () => {
    if (button === undo) document.execCommand('undo');
    else if (button === color) document.execCommand('foreColor', false, primary());
    else document.execCommand(formats.get(button));
    requestAnimationFrame(show);
  });
  note.addEventListener('keyup', show);
  note.addEventListener('pointerup', show);
}
