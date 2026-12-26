// The toolbar formats the selected text, or what is typed next, and shows the format at the cursor.
function formatNote(app) {
  const note = app.querySelector('[data-note]'), toolbar = app.querySelector('m-toolbar');
  const formats = { Bold: 'bold', Italic: 'italic', Underline: 'underline' };
  const primary = () => getComputedStyle(note).getPropertyValue('--mtrl-sys-color-primary').trim();
  const show = () => {
    for (const button of toolbar.querySelectorAll('m-icon-button')) {
      const format = formats[button.getAttribute('aria-label')];
      if (format) button.toggleAttribute('selected', document.queryCommandState(format));
    }
  };
  // A press on the toolbar leaves the note its selection.
  toolbar.addEventListener('mousedown', (event) => event.preventDefault());
  toolbar.addEventListener('click', (event) => {
    const label = event.target.closest('m-icon-button')?.getAttribute('aria-label');
    if (label === 'Undo') document.execCommand('undo');
    else if (label === 'Text color') document.execCommand('foreColor', false, primary());
    else if (formats[label]) document.execCommand(formats[label]);
    requestAnimationFrame(show);
  });
  note.addEventListener('keyup', show);
  note.addEventListener('pointerup', show);
}
