// The button counts the people chosen; it and the actions close the sheet.
function sharePhoto(app, signal) {
  const people = app.querySelector('[data-sheet-people]'), send = app.querySelector('[data-sheet-send]');
  people.addEventListener('change', () => {
    const count = people.value.length;
    send.textContent = count ? `Send to ${count}` : 'Send';
    send.toggleAttribute('disabled', !count);
  }, { signal });
  for (const button of app.querySelectorAll('[data-sheet-close]')) button.addEventListener('click', () => app.querySelector('m-bottom-sheet').close(), { signal });
}
